"""Tests for cloud storage configuration and safe object naming."""
import os
import unittest
from unittest.mock import patch

from cloud_storage import (
    CloudStorageConfig,
    CloudStorageNotConfigured,
    CloudObjectStore,
    SupabaseAuthConfig,
    SupabaseObjectStore,
    safe_filename,
)


class CloudStorageTests(unittest.TestCase):
    def test_missing_credentials_fail_closed(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(CloudStorageNotConfigured):
                CloudStorageConfig.from_env()

    def test_config_reads_cloud_providers_and_quotas(self):
        env = {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_ANON_KEY": "anon",
            "SUPABASE_SERVICE_ROLE_KEY": "service-secret",
            "R2_ACCOUNT_ID": "account",
            "R2_ACCESS_KEY_ID": "access",
            "R2_SECRET_ACCESS_KEY": "secret",
            "R2_BUCKET_NAME": "private-bucket",
            "PER_USER_STORAGE_BYTES": "1024",
        }
        with patch.dict(os.environ, env, clear=True):
            config = CloudStorageConfig.from_env()
        self.assertEqual(config.per_user_storage_bytes, 1024)
        self.assertEqual(config.r2_endpoint_url, "https://account.r2.cloudflarestorage.com")

    def test_invalid_quota_fails_closed(self):
        env = {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_ANON_KEY": "anon",
            "SUPABASE_SERVICE_ROLE_KEY": "service-secret",
            "R2_ACCOUNT_ID": "account",
            "R2_ACCESS_KEY_ID": "access",
            "R2_SECRET_ACCESS_KEY": "secret",
            "R2_BUCKET_NAME": "private-bucket",
            "MAX_UPLOAD_BYTES": "-1",
        }
        with patch.dict(os.environ, env, clear=True):
            with self.assertRaises(CloudStorageNotConfigured):
                CloudStorageConfig.from_env()

    def test_filename_is_sanitized(self):
        self.assertEqual(safe_filename("../../my resume?.pdf"), "my_resume_.pdf")
        self.assertEqual(safe_filename(""), "upload.bin")

    def test_table_allowlist_rejects_arbitrary_table(self):
        from cloud_storage import CloudDataStore
        with self.assertRaises(ValueError):
            CloudDataStore._check_table("auth.users")


    def test_update_owned_scopes_update_to_user_and_record(self):
        from cloud_storage import CloudDataStore

        class Query:
            def __init__(self):
                self.filters = []
                self.updated = None
            def update(self, values):
                self.updated = values
                return self
            def eq(self, key, value):
                self.filters.append((key, value))
                return self
            def execute(self):
                return type("Response", (), {"data": [{"id": "row-1", "user_id": "user-1"}]})()

        query = Query()
        fake_admin = type("Admin", (), {"table": lambda self, name: query})()
        store = object.__new__(CloudDataStore)
        store.admin = fake_admin
        row = store.update_owned("task_runs", "user-1", "row-1", {"status": "completed"})
        self.assertEqual(row["id"], "row-1")
        self.assertEqual(query.filters, [("user_id", "user-1"), ("id", "row-1")])
        self.assertEqual(query.updated, {"status": "completed"})

    def test_auth_and_storage_config_support_anon_plus_supabase_storage_without_service_role(self):
        env = {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_ANON_KEY": "sb_publishable_123",
        }
        with patch.dict(os.environ, env, clear=True):
            auth_cfg = SupabaseAuthConfig.from_env()
            storage_cfg = CloudStorageConfig.from_env()
        self.assertEqual(auth_cfg.supabase_service_role_key, "")
        self.assertEqual(storage_cfg.storage_provider, "supabase")
        self.assertEqual(storage_cfg.supabase_bucket_name, "user-documents")

    def test_partial_r2_credentials_fail_closed(self):
        env = {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_ANON_KEY": "anon",
            "R2_ACCOUNT_ID": "account-only",
        }
        with patch.dict(os.environ, env, clear=True):
            with self.assertRaises(CloudStorageNotConfigured):
                CloudStorageConfig.from_env()

    def test_user_jwt_mode_uses_rls_client_and_supabase_object_store(self):
        from cloud_storage import CloudDataStore

        auth_calls = []

        class FakePostgrest:
            def auth(self, token):
                auth_calls.append(token)

        class FakeQuery:
            def __init__(self):
                self.inserted = None
            def insert(self, payload):
                self.inserted = payload
                return self
            def execute(self):
                return type("Resp", (), {"data": [{"id": "row-jwt", **self.inserted}]})()

        class FakeClient:
            def __init__(self):
                self.postgrest = FakePostgrest()
                self.q = FakeQuery()
                self.rpc_calls = []
            def table(self, name):
                return self.q
            def rpc(self, fn, params):
                self.rpc_calls.append((fn, params))
                return type("Exec", (), {"execute": lambda self2: type("R", (), {"data": params.get("p_bytes", 0)})()})()

        fake_client = FakeClient()
        store = object.__new__(CloudDataStore)
        store.config = SupabaseAuthConfig("https://example.supabase.co", "anon", "")
        store.admin = None
        store.auth_client = fake_client
        store._make_rls_client = lambda token: (fake_client.postgrest.auth(token) or fake_client)

        uid = "11111111-2222-3333-4444-555555555555"
        row = store.insert_owned("memories", uid, {"category": "c", "memory_key": "k", "memory_value": "v"}, access_token="jwt-abc")
        self.assertEqual(row["id"], "row-jwt")
        self.assertIn("jwt-abc", auth_calls)
        used = store.reserve_storage(uid, 512, 1024, 4096, access_token="jwt-abc")
        self.assertEqual(used, 512)
        self.assertEqual(fake_client.rpc_calls[0][0], "reserve_my_storage")

        class FakeBucket:
            def __init__(self):
                self.uploaded = None
            def upload(self, path, file, file_options=None):
                self.uploaded = (path, file, file_options)
            def create_signed_url(self, path, expires_in):
                return {"signedURL": f"https://example.supabase.co/storage/v1/object/sign/{path}?exp={expires_in}"}
            def remove(self, paths):
                self.removed = paths

        bucket = FakeBucket()
        obj_store = object.__new__(SupabaseObjectStore)
        obj_store.config = CloudStorageConfig(
            supabase_url="https://example.supabase.co",
            supabase_anon_key="anon",
            supabase_service_role_key="",
            storage_provider="supabase",
            supabase_bucket_name="user-documents",
        )
        obj_store._bucket_for_token = lambda token: bucket
        meta = obj_store.upload_bytes(uid, "cv.pdf", b"%PDF-1.4", "application/pdf", access_token="jwt-abc")
        self.assertTrue(meta["object_key"].startswith(f"{uid}/"))
        signed = obj_store.create_download_url(meta["object_key"], expires_seconds=120, access_token="jwt-abc")
        self.assertIn(f"{uid}/", signed)


if __name__ == "__main__":
    unittest.main()
