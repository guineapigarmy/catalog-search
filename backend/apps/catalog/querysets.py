"""Search and filter methods for products.

Each one returns the queryset untouched for empty input, so the view can chain
all three with whatever the request sent.
"""

from collections.abc import Iterable

from django.db import models
from django.db.models import Count, Exists, OuterRef, Q


class TagMatch(models.TextChoices):
    ANY = "any", "Any selected tag"
    ALL = "all", "All selected tags"


class ProductQuerySet(models.QuerySet):
    # Caps how big a WHERE clause one request can build.
    MAX_SEARCH_TERMS = 10

    def for_listing(self):
        """Category and tags for a list, without a query per product."""
        return self.select_related("category").prefetch_related("tags")

    def search(self, text: str | None):
        """Every word of `text` must appear in the description, in any case or order.

        Each word is a LIKE '%word%' lookup. On a large table the trigram index
        on Product serves these; a B-tree index cannot.
        """
        terms = (text or "").split()[: self.MAX_SEARCH_TERMS]
        if not terms:
            return self
        condition = Q()
        for term in terms:
            condition &= Q(description__icontains=term)
        return self.filter(condition)

    def in_categories(self, category_ids: Iterable[int] | None):
        ids = set(category_ids or ())
        if not ids:
            return self
        return self.filter(category_id__in=ids)

    def with_tags(self, tag_ids: Iterable[int] | None, match: str = TagMatch.ANY):
        """Products with any (default) or all of the given tags.

        Both go through a subquery on the link table. Joining tags would return
        a product once per matching tag and need .distinct(), which gets messy
        with ordering and pagination counts.
        """
        match = TagMatch(match)  # ValueError for anything but "any" or "all"
        ids = set(tag_ids or ())  # duplicates would break the ALL count below
        if not ids:
            return self

        links = self.model.tags.through.objects.filter(tag_id__in=ids)

        if match == TagMatch.ALL:
            # GROUP BY product_id HAVING COUNT(*) = number of tags. Exact, since
            # each (product, tag) pair appears once.
            products_with_all = (
                links.values("product_id")
                .annotate(matched=Count("tag_id"))
                .filter(matched=len(ids))
                .values("product_id")
            )
            return self.filter(pk__in=products_with_all)

        # WHERE EXISTS (SELECT 1 FROM links WHERE product_id = product.id AND tag_id IN (...))
        return self.filter(Exists(links.filter(product_id=OuterRef("pk"))))
