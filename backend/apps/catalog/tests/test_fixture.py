from django.test import TestCase

from apps.catalog.models import Category, Product, Tag


class SampleDataFixtureTests(TestCase):
    fixtures = ["sample_data"]

    def test_meets_the_minimum_counts(self):
        self.assertGreaterEqual(Category.objects.count(), 5)
        self.assertGreaterEqual(Tag.objects.count(), 10)
        self.assertGreaterEqual(Product.objects.count(), 20)

    def test_every_row_passes_model_validation(self):
        for model in (Category, Tag, Product):
            for obj in model.objects.all():
                with self.subTest(obj=str(obj)):
                    obj.full_clean()

    def test_every_product_has_a_description_and_tags(self):
        self.assertFalse(Product.objects.filter(description="").exists())
        self.assertFalse(Product.objects.filter(tags=None).exists())
