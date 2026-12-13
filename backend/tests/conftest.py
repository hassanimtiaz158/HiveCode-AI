import pytest


@pytest.fixture
def anyio_backend():
    """Restrict anyio async tests to asyncio (asyncpg and langgraph do not support trio)."""
    return "asyncio"
