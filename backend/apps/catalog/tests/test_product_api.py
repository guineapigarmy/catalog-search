from decimal import Decimal

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.catalog.models import Category

from .helpers import CatalogDataMixin, make_product

PRODUCTS_URL = reverse("product-list")


class ProductListTests(CatalogDataMixin, APITestCase):
    def get_names(self, params=None):
        response = self.client.get(PRODUCTS_URL, params)
        self.assertEqual(response.status_code, 200, response.data)
        return [product["name"] for product in response.data["results"]]

    def test_response_shape(self):
        response = self.client.get(PRODUCTS_URL, {"search": "drywall"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0],
            {
                "id": self.old_work.pk,
                "name": "Old Work Box",
                "sku": self.old_work.sku,
                "description": "Plastic box for mounting in existing drywall.",
                "price": "1.20",
                "category": {"id": self.boxes.pk, "name": "Boxes"},
                "tags": [],
                "created_at": response.data["results"][0]["created_at"],
                "updated_at": response.data["results"][0]["updated_at"],
            },
        )

    def test_nested_tags_are_sorted_by_name(self):
        response = self.client.get(PRODUCTS_URL, {"search": "grounding"})
        tags = [tag["name"] for tag in response.data["results"][0]["tags"]]
        self.assertEqual(tags, ["copper", "outdoor", "ul-listed"])

    def test_all_filters_combine(self):
        names = self.get_names(
            {
                "search": "outdoor",
                "category": [self.conduit.pk, self.boxes.pk],
                "tags": [self.copper.pk, self.ul_listed.pk],
                "tags_match": "all",
            }
        )
        self.assertEqual(names, ["Weatherproof Box"])

    def test_tags_match_defaults_to_any(self):
        names = self.get_names({"tags": [self.indoor.pk, self.outdoor.pk]})
        self.assertEqual(len(names), 5)

    def test_blank_parameters_are_ignored(self):
        names = self.get_names({"search": "", "category": "", "tags": "", "tags_match": ""})
        self.assertEqual(len(names), 6)

    def test_invalid_parameters_are_rejected(self):
        cases = {
            "non-numeric category": ({"category": "abc"}, "category"),
            "unknown category": ({"category": 999999}, "category"),
            "unknown tag": ({"tags": [self.copper.pk, 999999]}, "tags"),
            "unsupported tags_match": ({"tags_match": "some"}, "tags_match"),
            "search too long": ({"search": "x" * 201}, "search"),
        }
        for label, (params, field) in cases.items():
            with self.subTest(label):
                response = self.client.get(PRODUCTS_URL, params)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.data)

    def test_default_order_is_by_name(self):
        names = self.get_names()
        self.assertEqual(names, sorted(names))

    def test_ordering_breaks_ties_by_id(self):
        # PVC and EMT conduit cost the same; the lower id comes first either way.
        response = self.client.get(PRODUCTS_URL, {"ordering": "-price", "search": "tub"})
        ids = [product["id"] for product in response.data["results"]]
        self.assertEqual(ids, sorted([self.pvc.pk, self.emt.pk]))

    def test_ordering_by_price(self):
        response = self.client.get(PRODUCTS_URL, {"ordering": "-price"})
        prices = [Decimal(product["price"]) for product in response.data["results"]]
        self.assertEqual(prices, sorted(prices, reverse=True))

    def test_unknown_ordering_field_is_ignored(self):
        self.assertEqual(self.get_names({"ordering": "description"}), self.get_names())


class ProductPaginationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Fittings")
        # Equal names and prices, so only the id tie-breaker orders them.
        for _ in range(30):
            make_product(category, name="Locknut", price="0.50")

    def test_pages_cover_every_product_exactly_once(self):
        seen = []
        url = PRODUCTS_URL + "?ordering=price"
        while url:
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertLessEqual(len(response.data["results"]), 12)
            seen += [product["id"] for product in response.data["results"]]
            url = response.data["next"]
        self.assertEqual(len(seen), 30)
        self.assertEqual(len(set(seen)), 30)

    def test_page_past_the_end_is_404(self):
        self.assertEqual(self.client.get(PRODUCTS_URL, {"page": 99}).status_code, 404)


class QueryCountTests(CatalogDataMixin, APITestCase):
    def add_products(self, number):
        for i in range(number):
            make_product(self.wire, name=f"Extra {i}", tags=[self.copper, self.indoor])

    def test_unfiltered_list(self):
        # COUNT for pagination, products joined to categories, then their tags.
        with self.assertNumQueries(3):
            self.client.get(PRODUCTS_URL)
        self.add_products(20)
        with self.assertNumQueries(3):
            self.client.get(PRODUCTS_URL)

    def test_filtered_list(self):
        # Plus one query each to check the category and tag ids exist.
        params = {"search": "copper", "category": self.wire.pk, "tags": self.copper.pk}
        with self.assertNumQueries(5):
            self.client.get(PRODUCTS_URL, params)
        self.add_products(20)
        with self.assertNumQueries(5):
            self.client.get(PRODUCTS_URL, params)


class FacetEndpointTests(CatalogDataMixin, APITestCase):
    def test_categories_with_product_counts(self):
        with self.assertNumQueries(1):
            response = self.client.get(reverse("category-list"))
        self.assertEqual(
            [(row["name"], row["product_count"]) for row in response.data],
            [("Boxes", 2), ("Conduit", 2), ("Wire", 2)],
        )

    def test_tags_with_product_counts(self):
        with self.assertNumQueries(1):
            response = self.client.get(reverse("tag-list"))
        self.assertEqual(
            [(row["name"], row["product_count"]) for row in response.data],
            [("copper", 2), ("indoor", 2), ("outdoor", 3), ("ul-listed", 3)],
        )

    def test_api_is_read_only(self):
        response = self.client.post(PRODUCTS_URL, {"name": "x"})
        self.assertEqual(response.status_code, 405)
