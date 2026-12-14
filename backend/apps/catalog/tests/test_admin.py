from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse

from apps.catalog.models import Category, Product, Tag

from .helpers import CatalogDataMixin, make_product


class AdminTestCase(CatalogDataMixin, TestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.admin_user = get_user_model().objects.create_superuser("admin", "", "password")

    def setUp(self):
        self.client.force_login(self.admin_user)

    def count_queries(self, url):
        with CaptureQueriesContext(connection) as context:
            response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        return len(context.captured_queries)


class ChangelistTests(AdminTestCase):
    def test_changelists_do_not_query_per_row(self):
        for model in ("product", "category", "tag"):
            with self.subTest(model):
                url = reverse(f"admin:catalog_{model}_changelist")
                before = self.count_queries(url)
                # Each pass adds a row to all three changelists.
                for i in range(10):
                    category = Category.objects.create(name=f"Extra {model} {i}")
                    tag = Tag.objects.create(name=f"extra {model} {i}")
                    make_product(category, tags=[self.copper, tag])
                self.assertEqual(self.count_queries(url), before)

    def test_product_list_shows_tags(self):
        response = self.client.get(reverse("admin:catalog_product_changelist"))
        self.assertContains(response, "copper, outdoor, ul-listed")

    def test_category_list_shows_product_counts(self):
        response = self.client.get(reverse("admin:catalog_category_changelist"), {"o": "2"})
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, '<td class="field-product_count">2</td>', count=3)

    def test_product_search_and_tag_filter(self):
        url = reverse("admin:catalog_product_changelist")
        response = self.client.get(url, {"q": "grounding"})
        self.assertEqual(list(response.context["cl"].result_list), [self.weatherproof])
        response = self.client.get(url, {"tags__id__exact": self.indoor.pk})
        self.assertCountEqual(response.context["cl"].result_list, [self.thhn, self.emt])


class AddFormTests(AdminTestCase):
    def test_add_product_with_several_tags(self):
        response = self.client.post(
            reverse("admin:catalog_product_add"),
            {
                "name": "Junction Box",
                "sku": "JB-4",
                "category": self.boxes.pk,
                "price": "3.75",
                "description": "4 in square steel junction box.",
                "tags": [self.indoor.pk, self.ul_listed.pk],
            },
        )
        self.assertEqual(response.status_code, 302, getattr(response, "context", None))
        product = Product.objects.get(sku="JB-4")
        self.assertCountEqual(product.tags.all(), [self.indoor, self.ul_listed])

    def autocomplete(self, field, term):
        response = self.client.get(
            reverse("admin:autocomplete"),
            {"app_label": "catalog", "model_name": "product", "field_name": field, "term": term},
        )
        return [result["text"] for result in response.json()["results"]]

    def test_tag_field_autocompletes_by_name(self):
        self.assertEqual(self.autocomplete("tags", "OUT"), ["outdoor"])

    def test_autocomplete_results_are_in_name_order(self):
        # Created last, so id order would put them at the end.
        Tag.objects.create(name="aluminum-conductor")
        Category.objects.create(name="Anchors")
        self.assertEqual(
            self.autocomplete("tags", "o"),
            ["aluminum-conductor", "copper", "indoor", "outdoor"],
        )
        self.assertEqual(self.autocomplete("category", "o"), ["Anchors", "Boxes", "Conduit"])

    def test_duplicate_category_name_shows_a_form_error(self):
        response = self.client.post(reverse("admin:catalog_category_add"), {"name": "wire"})
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "A category with this name already exists.")
        self.assertEqual(Category.objects.filter(name__iexact="wire").count(), 1)

    def test_negative_price_shows_a_form_error(self):
        response = self.client.post(
            reverse("admin:catalog_product_add"),
            {
                "name": "Bad",
                "sku": "BAD-1",
                "category": self.boxes.pk,
                "price": "-1",
                "description": "x",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Ensure this value is greater than or equal to 0.")
        self.assertFalse(Product.objects.filter(sku="BAD-1").exists())
