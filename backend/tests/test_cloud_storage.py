"""Tests for cloud storage configuration and safe object naming."""
import os
import unittest
from unittest.mock import patch

from cloud_storage import (
    CloudStorageConfig,
    CloudStorageNotConfigured,
    CloudObjectStore,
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


if __name__ == "__main__":
    unittest.main()
