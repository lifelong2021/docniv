import pytest
from worker.app.phase3_ops import validate_public_url

@pytest.mark.parametrize(
    "bad_url",
    [
        "http://127.0.0.1/admin",
        "http://localhost:8000",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "http://192.168.1.1/router",
        "file:///etc/passwd",
    ],
)
def test_blocks_internal_and_metadata_urls(bad_url):
    with pytest.raises(ValueError):
        validate_public_url(bad_url)
