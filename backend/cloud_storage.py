"""Cloud-only persistence primitives for Neural AI OS.

Persistent user data must live in Supabase Postgres and Cloudflare R2.
This module intentionally has no SQLite or local-disk fallback.
"""
from __future__ import annotations

import os
import re
import uuid
from dataclasses import dataclass
from io import BytesIO
from typing import Any, Dict, List, Optional


class CloudStorageNotConfigured(RuntimeError):
    """Raised when required cloud credentials are missing."""


class CloudQuotaExceeded(RuntimeError):
    """Raised before an upload would exceed an application-enforced free quota."""


@dataclass(frozen=True)
class SupabaseAuthConfig:
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str

    @classmethod
    def from_env(cls) -> "SupabaseAuthConfig":
        values = {
            "SUPABASE_URL": os.getenv("SUPABASE_URL", "").strip(),
            "SUPABASE_ANON_KEY": os.getenv("SUPABASE_ANON_KEY", "").strip(),
            "SUPABASE_SERVICE_ROLE_KEY": os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        }
        missing = [name for name, value in values.items() if not value]
        if missing:
            raise CloudStorageNotConfigured(
                "Supabase is not configured. Missing: " + ", ".join(sorted(missing))
            )
        return cls(
            supabase_url=values["SUPABASE_URL"],
            supabase_anon_key=values["SUPABASE_ANON_KEY"],
            supabase_service_role_key=values["SUPABASE_SERVICE_ROLE_KEY"],
        )


@dataclass(frozen=True)
class CloudStorageConfig:
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    r2_endpoint_url: str
    r2_access_key_id: str
    r2_secret_access_key: str
    r2_bucket_name: str
    max_upload_bytes: int = 15 * 1024 * 1024
    per_user_storage_bytes: int = 512 * 1024 * 1024
    total_storage_budget_bytes: int = 8 * 1024 * 1024 * 1024

    @classmethod
    def from_env(cls) -> "CloudStorageConfig":
        account_id = os.getenv("R2_ACCOUNT_ID", "").strip()
        values = {
            "SUPABASE_URL": os.getenv("SUPABASE_URL", "").strip(),
            "SUPABASE_ANON_KEY": os.getenv("SUPABASE_ANON_KEY", "").strip(),
            "SUPABASE_SERVICE_ROLE_KEY": os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
            "R2_ACCESS_KEY_ID": os.getenv("R2_ACCESS_KEY_ID", "").strip(),
            "R2_SECRET_ACCESS_KEY": os.getenv("R2_SECRET_ACCESS_KEY", "").strip(),
            "R2_BUCKET_NAME": os.getenv("R2_BUCKET_NAME", "").strip(),
        }
        missing = [name for name, value in values.items() if not value]
        if not account_id:
            missing.append("R2_ACCOUNT_ID")
        if missing:
            raise CloudStorageNotConfigured(
                "Cloud storage is not configured. Missing: " + ", ".join(sorted(missing))
            )
        return cls(
            supabase_url=values["SUPABASE_URL"],
            supabase_anon_key=values["SUPABASE_ANON_KEY"],
            supabase_service_role_key=values["SUPABASE_SERVICE_ROLE_KEY"],
            r2_endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
            r2_access_key_id=values["R2_ACCESS_KEY_ID"],
            r2_secret_access_key=values["R2_SECRET_ACCESS_KEY"],
            r2_bucket_name=values["R2_BUCKET_NAME"],
            max_upload_bytes=_positive_int("MAX_UPLOAD_BYTES", 15 * 1024 * 1024),
            per_user_storage_bytes=_positive_int("PER_USER_STORAGE_BYTES", 512 * 1024 * 1024),
            total_storage_budget_bytes=_positive_int(
                "TOTAL_STORAGE_BUDGET_BYTES", 8 * 1024 * 1024 * 1024
            ),
        )


def _positive_int(name: str, default: int) -> int:
    raw = os.getenv(name, str(default)).strip()
    try:
        value = int(raw)
    except ValueError as exc:
        raise CloudStorageNotConfigured(f"{name} must be a positive integer") from exc
    if value <= 0:
        raise CloudStorageNotConfigured(f"{name} must be a positive integer")
    return value


def safe_filename(filename: str) -> str:
    """Return a display-safe filename; object keys are always server-generated."""
    base = (filename or "upload.bin").replace("\\", "/").split("/")[-1].strip()
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned[:180] or "upload.bin"


class CloudDataStore:
    """Supabase admin client with explicit user scoping on every data operation."""

    ALLOWED_TABLES = {
        "profiles", "user_preferences", "conversations", "messages", "memories",
        "knowledge_items", "task_runs", "task_steps", "activity_events",
        "documents", "job_applications", "skills", "user_storage_usage",
    }

    def __init__(self, config: SupabaseAuthConfig | CloudStorageConfig):
        from supabase import create_client

        self.config = config
        self.admin = create_client(
            config.supabase_url, config.supabase_service_role_key
        )
        self.auth_client = create_client(
            config.supabase_url, config.supabase_anon_key
        )

    def authenticate(self, access_token: str) -> Dict[str, Any]:
        """Validate a Supabase access token with Auth; never trust a client user ID."""
        if not access_token:
            raise PermissionError("Authentication required")
        response = self.auth_client.auth.get_user(access_token)
        user = getattr(response, "user", None)
        if not user or not getattr(user, "id", None):
            raise PermissionError("Invalid or expired access token")
        return {"id": str(user.id), "email": getattr(user, "email", None)}

    def list_owned(
        self,
        table: str,
        user_id: str,
        limit: int = 100,
        order_by: str = "created_at",
        desc: bool = True,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[dict]:
        self._check_table(table)
        query = self.admin.table(table).select("*").eq("user_id", user_id)
        for col, val in (filters or {}).items():
            query = query.eq(col, val)
        result = query.order(order_by, desc=desc).limit(min(max(limit, 1), 500)).execute()
        return result.data or []

    def insert_owned(self, table: str, user_id: str, values: Dict[str, Any]) -> dict:
        self._check_table(table)
        payload = {**values, "user_id": user_id}
        result = self.admin.table(table).insert(payload).execute()
        if not result.data:
            raise RuntimeError(f"Cloud insert did not return a row for {table}")
        return result.data[0]

    def update_owned(self, table: str, user_id: str, row_id: str, values: Dict[str, Any]) -> dict:
        """Update one row only when it belongs to the authenticated user."""
        self._check_table(table)
        result = (
            self.admin.table(table).update(values)
            .eq("user_id", user_id).eq("id", row_id).execute()
        )
        if not result.data:
            raise LookupError(f"Owned {table} record was not found")
        return result.data[0]

    def get_profile(self, user_id: str) -> Optional[dict]:
        result = (
            self.admin.table("profiles").select("*").eq("user_id", user_id).limit(1).execute()
        )
        return result.data[0] if result.data else None

    def upsert_profile(self, user_id: str, values: Dict[str, Any]) -> dict:
        result = self.admin.table("profiles").upsert(
            {**values, "user_id": user_id}, on_conflict="user_id"
        ).execute()
        if not result.data:
            raise RuntimeError("Cloud profile upsert did not return a row")
        return result.data[0]

    def upsert_memory(
        self,
        user_id: str,
        category: str,
        memory_key: str,
        memory_value: Any,
        source_ref: Optional[str] = None,
        confidence: Optional[float] = None,
    ) -> dict:
        payload: Dict[str, Any] = {
            "user_id": user_id,
            "category": category,
            "memory_key": memory_key,
            "memory_value": memory_value,
        }
        if source_ref is not None:
            payload["source_ref"] = source_ref
        if confidence is not None:
            payload["confidence"] = confidence
        result = self.admin.table("memories").upsert(
            payload, on_conflict="user_id,category,memory_key"
        ).execute()
        if not result.data:
            raise RuntimeError("Cloud memory upsert did not return a row")
        return result.data[0]

    def reserve_storage(
        self, user_id: str, byte_count: int, user_limit: int, total_limit: int
    ) -> int:
        try:
            result = self.admin.rpc(
                "reserve_user_storage",
                {
                    "p_user_id": user_id,
                    "p_bytes": byte_count,
                    "p_user_limit": user_limit,
                    "p_total_limit": total_limit,
                },
            ).execute()
            return int(result.data or 0)
        except Exception as exc:
            message = str(exc)
            if "USER_STORAGE_QUOTA_EXCEEDED" in message:
                raise CloudQuotaExceeded("Your per-user cloud storage quota has been reached") from exc
            if "GLOBAL_STORAGE_BUDGET_REACHED" in message:
                raise CloudQuotaExceeded("The product's shared free cloud-storage budget has been reached") from exc
            raise

    def release_storage(self, user_id: str, byte_count: int) -> int:
        result = self.admin.rpc(
            "release_user_storage",
            {"p_user_id": user_id, "p_bytes": byte_count},
        ).execute()
        return int(result.data or 0)

    def get_owned(self, table: str, user_id: str, row_id: str) -> Optional[dict]:
        self._check_table(table)
        result = (
            self.admin.table(table).select("*").eq("user_id", user_id)
            .eq("id", row_id).limit(1).execute()
        )
        return result.data[0] if result.data else None

    def delete_owned(self, table: str, user_id: str, row_id: str) -> None:
        self._check_table(table)
        self.admin.table(table).delete().eq("user_id", user_id).eq("id", row_id).execute()

    @classmethod
    def _check_table(cls, table: str) -> None:
        if table not in cls.ALLOWED_TABLES:
            raise ValueError("Table is not available through the cloud data interface")


class CloudObjectStore:
    """Private Cloudflare R2 object store. No local file writes are performed."""

    def __init__(self, config: CloudStorageConfig):
        import boto3
        from botocore.config import Config as BotoConfig

        self.config = config
        self.client = boto3.client(
            "s3",
            endpoint_url=config.r2_endpoint_url,
            aws_access_key_id=config.r2_access_key_id,
            aws_secret_access_key=config.r2_secret_access_key,
            region_name="auto",
            config=BotoConfig(signature_version="s3v4"),
        )

    def build_object_key(self, user_id: str, filename: str) -> str:
        # User ID comes from verified Supabase Auth, never from request JSON.
        safe_user_id = re.sub(r"[^a-fA-F0-9-]", "", user_id)
        if not safe_user_id:
            raise ValueError("Invalid authenticated user ID")
        return f"{safe_user_id}/{uuid.uuid4().hex}/{safe_filename(filename)}"

    def upload_bytes(
        self, user_id: str, filename: str, content: bytes, content_type: str
    ) -> Dict[str, Any]:
        if not content:
            raise ValueError("Cannot upload an empty file")
        if len(content) > self.config.max_upload_bytes:
            raise ValueError(
                f"File exceeds the {self.config.max_upload_bytes // (1024 * 1024)} MB upload limit"
            )
        key = self.build_object_key(user_id, filename)
        self.client.put_object(
            Bucket=self.config.r2_bucket_name,
            Key=key,
            Body=BytesIO(content),
            ContentLength=len(content),
            ContentType=content_type or "application/octet-stream",
            Metadata={"owner_id": user_id},
        )
        return {
            "object_key": key,
            "filename": safe_filename(filename),
            "size_bytes": len(content),
            "content_type": content_type or "application/octet-stream",
        }

    def create_download_url(self, object_key: str, expires_seconds: int = 300) -> str:
        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.config.r2_bucket_name, "Key": object_key},
            ExpiresIn=min(max(expires_seconds, 30), 900),
        )

    def delete_object(self, object_key: str) -> None:
        self.client.delete_object(Bucket=self.config.r2_bucket_name, Key=object_key)


@dataclass
class CloudServices:
    config: CloudStorageConfig
    data: CloudDataStore
    objects: CloudObjectStore

    def upload_document(
        self,
        user_id: str,
        filename: str,
        content: bytes,
        content_type: str,
        document_type: str = "context",
        is_resume: bool = False,
        extracted_text: str = "",
    ) -> dict:
        if not content:
            raise ValueError("Cannot upload an empty file")
        if len(content) > self.config.max_upload_bytes:
            raise ValueError("File exceeds the configured upload limit")

        self.data.reserve_storage(
            user_id,
            len(content),
            self.config.per_user_storage_bytes,
            self.config.total_storage_budget_bytes,
        )
        uploaded = None
        try:
            uploaded = self.objects.upload_bytes(
                user_id, filename, content, content_type
            )
            row = self.data.insert_owned(
                "documents",
                user_id,
                {
                    **uploaded,
                    "object_key": uploaded["object_key"],
                    "content_type": uploaded["content_type"],
                    "size_bytes": uploaded["size_bytes"],
                    "document_type": document_type,
                    "is_resume": is_resume,
                    "extracted_text": extracted_text[:80000],
                },
            )
            return row
        except Exception:
            cleanup_succeeded = True
            if uploaded:
                try:
                    self.objects.delete_object(uploaded["object_key"])
                except Exception:
                    cleanup_succeeded = False
            if cleanup_succeeded:
                self.data.release_storage(user_id, len(content))
            raise

    def delete_document(self, user_id: str, document_id: str) -> bool:
        row = self.data.get_owned("documents", user_id, document_id)
        if not row:
            return False
        self.objects.delete_object(row["object_key"])
        self.data.delete_owned("documents", user_id, document_id)
        self.data.release_storage(user_id, int(row["size_bytes"]))
        return True

    def list_documents(self, user_id: str, limit: int = 100) -> list[dict]:
        return self.data.list_owned("documents", user_id, limit)


def create_cloud_data_store() -> CloudDataStore:
    """Create Supabase-only data store (for profile, chat, memory, jobs, knowledge, task runs)."""
    config = SupabaseAuthConfig.from_env()
    return CloudDataStore(config)


def create_cloud_services() -> CloudServices:
    """Create full cloud services (Supabase + R2) or fail clearly; never fall back to local persistence."""
    config = CloudStorageConfig.from_env()
    return CloudServices(
        config=config,
        data=CloudDataStore(config),
        objects=CloudObjectStore(config),
    )
