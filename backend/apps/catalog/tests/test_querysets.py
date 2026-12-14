from django.test import TestCase

from apps.catalog.models import Product
from apps.catalog.querysets import ProductQuerySet, TagMatch

from .helpers import CatalogDataMixin


class QuerySetTestCase(CatalogDataMixin, TestCase):
    def assertProducts(self, queryset, expected):
        """Compare by product, and fail if the query returned any row twice."""
        rows = list(queryset)
        self.assertEqual(len(rows), len(set(rows)), "query returned duplicate rows")
        self.assertCountEqual(rows, expected)


class SearchTests(QuerySetTestCase):
    def test_matches_a_word_in_the_description(self):
        self.assertProducts(Product.objects.search("copper"), [self.thhn, self.weatherproof])

    def test_is_case_insensitive(self):
        self.assertProducts(Product.objects.search("COPPER"), [self.thhn, self.weatherproof])

    def test_matches_part_of_a_word(self):
        self.assertProducts(Product.objects.search("tub"), [self.pvc, self.emt])

    def test_requires_every_word_in_any_order(self):
        self.assertProducts(Product.objects.search("outdoor copper"), [self.weatherproof])
        self.assertProducts(Product.objects.search("copper   outdoor"), [self.weatherproof])

    def test_searches_the_description_only(self):
        # "THHN" and "Conduit" are only in product names.
        self.assertProducts(Product.objects.search("THHN"), [])
        self.assertProducts(Product.objects.search("Conduit"), [])

    def test_blank_or_missing_text_is_no_filter(self):
        everything = list(Product.objects.all())
        for text in (None, "", "   "):
            with self.subTest(text=text):
                self.assertProducts(Product.objects.search(text), everything)

    def test_like_wildcards_and_quotes_are_plain_text(self):
        # Django escapes % and _ in LIKE patterns and parameterises the value.
        for text in ("%", "_", "'; DROP TABLE catalog_product; --"):
            with self.subTest(text=text):
                self.assertProducts(Product.objects.search(text), [])

    def test_words_beyond_the_limit_are_ignored(self):
        text = " ".join(["copper"] * ProductQuerySet.MAX_SEARCH_TERMS + ["nonexistent"])
        self.assertProducts(Product.objects.search(text), [self.thhn, self.weatherproof])


class CategoryFilterTests(QuerySetTestCase):
    def test_one_category(self):
        self.assertProducts(Product.objects.in_categories([self.wire.pk]), [self.thhn, self.burial])

    def test_several_categories_match_any(self):
        self.assertProducts(
            Product.objects.in_categories([self.wire.pk, self.boxes.pk]),
            [self.thhn, self.burial, self.weatherproof, self.old_work],
        )

    def test_empty_is_no_filter(self):
        self.assertProducts(Product.objects.in_categories([]), list(Product.objects.all()))
        self.assertProducts(Product.objects.in_categories(None), list(Product.objects.all()))


class TagFilterTests(QuerySetTestCase):
    def test_one_tag(self):
        self.assertProducts(Product.objects.with_tags([self.indoor.pk]), [self.thhn, self.emt])

    def test_any_matches_products_with_at_least_one_tag(self):
        self.assertProducts(
            Product.objects.with_tags([self.indoor.pk, self.outdoor.pk], match=TagMatch.ANY),
            [self.thhn, self.burial, self.pvc, self.emt, self.weatherproof],
        )

    def test_any_is_the_default(self):
        ids = [self.copper.pk, self.indoor.pk]
        self.assertProducts(
            Product.objects.with_tags(ids), Product.objects.with_tags(ids, match=TagMatch.ANY)
        )

    def test_all_matches_products_with_every_tag(self):
        self.assertProducts(
            Product.objects.with_tags([self.outdoor.pk, self.ul_listed.pk], match=TagMatch.ALL),
            [self.pvc, self.weatherproof],
        )
        self.assertProducts(
            Product.objects.with_tags(
                [self.copper.pk, self.outdoor.pk, self.ul_listed.pk], match=TagMatch.ALL
            ),
            [self.weatherproof],
        )

    def test_all_with_no_product_having_every_tag(self):
        self.assertProducts(
            Product.objects.with_tags([self.indoor.pk, self.outdoor.pk], match=TagMatch.ALL), []
        )

    def test_repeated_ids_count_once(self):
        # Without de-duplication, ALL would require 2 matches of a single tag.
        self.assertProducts(
            Product.objects.with_tags([self.indoor.pk, self.indoor.pk], match=TagMatch.ALL),
            [self.thhn, self.emt],
        )

    def test_a_product_matching_several_tags_is_returned_once(self):
        # The Weatherproof Box has all three tags; a join would return it 3 times.
        queryset = Product.objects.with_tags(
            [self.copper.pk, self.outdoor.pk, self.ul_listed.pk], match=TagMatch.ANY
        )
        self.assertProducts(queryset, [self.thhn, self.burial, self.pvc, self.weatherproof])
        self.assertEqual(queryset.count(), 4)

    def test_empty_is_no_filter(self):
        self.assertProducts(Product.objects.with_tags([]), list(Product.objects.all()))

    def test_unknown_match_is_rejected(self):
        with self.assertRaises(ValueError):
            Product.objects.with_tags([self.indoor.pk], match="some")


class CombinedFilterTests(QuerySetTestCase):
    def test_search_category_and_tags_combine_with_and(self):
        queryset = (
            Product.objects.search("runs")
            .in_categories([self.wire.pk, self.conduit.pk])
            .with_tags([self.indoor.pk])
        )
        self.assertProducts(queryset, [self.thhn, self.emt])

    def test_all_three_narrow_to_one_product(self):
        queryset = (
            Product.objects.search("outdoor")
            .in_categories([self.conduit.pk])
            .with_tags([self.ul_listed.pk], match=TagMatch.ALL)
        )
        self.assertProducts(queryset, [self.pvc])

    def test_order_of_chaining_does_not_matter(self):
        one_way = (
            Product.objects.search("aluminum")
            .with_tags([self.outdoor.pk])
            .in_categories([self.boxes.pk])
        )
        other_way = (
            Product.objects.in_categories([self.boxes.pk])
            .with_tags([self.outdoor.pk])
            .search("aluminum")
        )
        self.assertProducts(one_way, [self.weatherproof])
        self.assertProducts(other_way, [self.weatherproof])

    def test_for_listing_loads_relations_in_two_queries(self):
        with self.assertNumQueries(2):  # products joined to categories, then tags
            rows = [
                (product.category.name, [tag.name for tag in product.tags.all()])
                for product in Product.objects.for_listing()
            ]
        self.assertEqual(len(rows), 6)
