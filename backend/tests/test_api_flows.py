"""End-to-end FastAPI integration tests covering major Pakistan Property AI flows."""

import io
from fastapi.testclient import TestClient
from app.main import app


def test_full_marketplace_flows():
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        # 2. Catalog & Property Search + Budget Finder (Buy vs Rent separated)
        catalog = client.get("/api/properties/meta/catalog")
        assert catalog.status_code == 200
        assert len(catalog.json()["categories"]) >= 9

        buy_search = client.get("/api/properties", params={"listing_type": "buy", "city": "Lahore", "max_budget": 15000000})
        assert buy_search.status_code == 200
        assert buy_search.json()["total"] >= 1

        rent_search = client.get("/api/properties", params={"listing_type": "rent", "max_budget": 100000})
        assert rent_search.status_code == 200
        assert rent_search.json()["total"] >= 1
        first_prop_id = buy_search.json()["items"][0]["id"]

        # 3. Property Detail & Valuation (Market vs DC vs FBR)
        detail = client.get(f"/api/properties/{first_prop_id}")
        assert detail.status_code == 200
        valuation = client.get(f"/api/properties/{first_prop_id}/valuation")
        assert valuation.status_code == 200
        val_json = valuation.json()
        assert "market_valuation" in val_json
        assert "dc_valuation" in val_json
        assert "fbr_valuation" in val_json

        # 4. AI Property Search Chatbot with conversation context memory
        chat1 = client.post(
            "/api/chat",
            json={"message": "I want to buy a 5 Marla house near Raiwind Road, Lahore, with a budget of 1 Crore."},
        )
        assert chat1.status_code == 200
        c1 = chat1.json()
        assert c1["extracted_filters"]["city"] == "Lahore"
        assert c1["extracted_filters"]["listing_type"] == "buy"
        assert len(c1["properties"]) >= 1

        # Follow-up turn remembers city & buy mode
        chat2 = client.post(
            "/api/chat",
            json={"message": "What about Bahria Town under 1.5 Crore?", "conversation_id": c1["conversation_id"]},
        )
        assert chat2.status_code == 200
        assert chat2.json()["extracted_filters"]["city"] == "Lahore"

        # 5. User Registration, Login, Image Upload, Listing Submission & Admin Approval
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Bilal Test Seller",
                "email": "bilal.test@example.pk",
                "password": "Password123",
                "phone": "+92 300 9998877",
                "city": "Islamabad",
                "role": "user",
            },
        )
        assert reg.status_code in (201, 409)
        if reg.status_code == 201:
            user_token = reg.json()["access_token"]
        else:
            login_res = client.post(
                "/api/auth/login",
                json={"email": "bilal.test@example.pk", "password": "Password123"},
            )
            assert login_res.status_code == 200
            user_token = login_res.json()["access_token"]

        user_headers = {"Authorization": f"Bearer {user_token}"}

        # Real multipart image upload
        fake_img = io.BytesIO(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9")
        up = client.post(
            "/api/uploads/images",
            headers=user_headers,
            files={"files": ("house.jpg", fake_img, "image/jpeg")},
        )
        assert up.status_code == 200
        uploaded_url = up.json()["images"][0]["image_url"]

        # Create listing -> enters pending approval
        create_prop = client.post(
            "/api/properties",
            headers=user_headers,
            json={
                "title": "10 Marla Luxury Residence Sector G-11 Islamabad",
                "description": "Newly constructed 10 Marla house with 4 bedrooms and spacious lawn.",
                "listing_type": "buy",
                "property_type": "Houses",
                "city": "Islamabad",
                "area": "Sector G-11",
                "asking_price": 45000000,
                "size_value": 10,
                "size_unit": "Marla",
                "bedrooms": 4,
                "bathrooms": 4,
                "image_urls": [uploaded_url],
            },
        )
        assert create_prop.status_code == 201
        new_prop_id = create_prop.json()["id"]
        assert create_prop.json()["approval_status"] == "pending"

        # Favourite & Buying Inquiry
        fav = client.post(f"/api/inquiries/favourites/{first_prop_id}", headers=user_headers)
        assert fav.status_code == 200
        inq = client.post(
            "/api/inquiries/buying",
            headers=user_headers,
            json={
                "property_id": first_prop_id,
                "buyer_name": "Bilal Test",
                "buyer_email": "bilal.test@example.pk",
                "buyer_phone": "+92 300 9998877",
                "offered_price": 9500000,
                "message": "Interested in viewing this weekend.",
            },
        )
        assert inq.status_code == 201

        # 6. Admin Login, Moderation & Autonomous Agent Sync
        admin_login = client.post(
            "/api/auth/login",
            json={"email": "admin@pakistanpropertyai.pk", "password": "Admin@12345"},
        )
        assert admin_login.status_code == 200
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

        mod = client.patch(
            f"/api/admin/listings/{new_prop_id}/moderate",
            headers=admin_headers,
            json={"approval_status": "approved"},
        )
        assert mod.status_code == 200
        assert mod.json()["approval_status"] == "approved"

        overview = client.get("/api/admin/overview", headers=admin_headers)
        assert overview.status_code == 200
        assert overview.json()["total_properties"] >= 15

        jobs = client.get("/api/admin/agent/jobs", headers=admin_headers)
        assert jobs.status_code == 200
