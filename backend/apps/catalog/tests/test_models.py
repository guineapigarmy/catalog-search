from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError
from django.test import TestCase

from apps.catalog.models import Category, Product, Tag

from .helpers import make_product


class NameUniquenessTests(TestCase):
    def test_category_names_are_unique_ignoring_case(self):
        Category.objects.create(name="Wire")
        with self.assertRaisesMessage(ValidationError, "A category with this name already exists."):
            Category(name="WIRE").full_clean()
        with self.assertRaises(IntegrityError):
            Category.objects.create(name="wire")

    def test_tag_names_are_unique_ignoring_case(self):
        Tag.objects.create(name="Outdoor")
        with self.assertRaisesMessage(ValidationError, "A tag with this name already exists."):
            Tag(name="outdoor").full_clean()
        with self.assertRaises(IntegrityError):
            Tag.objects.create(name="OUTDOOR")


class ProductTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name="Boxes")

    def build(self, **overrides):
        values = {
            "name": "Box",
            "sku": "BOX-1",
            "description": "A box.",
            "price": Decimal("1.00"),
            "category": self.category,
        }
        return Product(**values | overrides)

    def test_tags_are_optional(self):
        self.build().full_clean()

    def test_negative_price_fails_validation(self):
        with self.assertRaises(ValidationError) as caught:
            self.build(price=Decimal("-0.01")).full_clean()
        self.assertIn("price", caught.exception.message_dict)

    def test_negative_price_is_refused_by_the_database(self):
        # save() skips validation, like loaddata and scripts do.
        with self.assertRaises(IntegrityError):
            self.build(price=Decimal("-1")).save()

    def test_sku_is_unique(self):
        self.build().save()
        with self.assertRaises(IntegrityError):
            self.build(name="Other box").save()

    def test_category_with_products_cannot_be_deleted(self):
        make_product(self.category)
        with self.assertRaises(ProtectedError):
            self.category.delete()

    def test_deleting_a_tag_only_removes_the_link(self):
        tag = Tag.objects.create(name="outdoor")
        product = make_product(self.category, tags=[tag])
        tag.delete()
        product.refresh_from_db()
        self.assertEqual(list(product.tags.all()), [])

    def test_string_representations(self):
        product = self.build()
        self.assertEqual(str(product), "Box (BOX-1)")
        self.assertEqual(str(self.category), "Boxes")
        self.assertEqual(str(Tag(name="outdoor")), "outdoor")
