from decimal import Decimal

from django.contrib.postgres.indexes import GinIndex, OpClass
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower, Upper

from .querysets import ProductQuerySet


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Category(TimeStampedModel):
    name = models.CharField(max_length=100)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"
        constraints = [
            # Case-insensitive: "Wire" and "wire" can't both exist.
            models.UniqueConstraint(
                Lower("name"),
                name="catalog_category_name_ci_unique",
                violation_error_message="A category with this name already exists.",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class Tag(TimeStampedModel):
    name = models.CharField(max_length=50)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                Lower("name"),
                name="catalog_tag_name_ci_unique",
                violation_error_message="A tag with this name already exists.",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class Product(TimeStampedModel):
    name = models.CharField(max_length=200)
    # Names can repeat; the SKU is what identifies a product.
    sku = models.CharField("SKU", max_length=32, unique=True)
    description = models.TextField(help_text="Searched by the product search box.")
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        # The validator gives the admin a form error. The check constraint
        # below also covers fixtures, scripts and raw SQL.
        validators=[MinValueValidator(Decimal("0"))],
    )
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    tags = models.ManyToManyField(Tag, related_name="products", blank=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        # pk breaks ties between equal names, so pages don't shuffle.
        ordering = ["name", "pk"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(price__gte=0),
                name="catalog_product_price_non_negative",
                violation_error_message="Price can't be negative.",
            ),
        ]
        indexes = [
            # Trigram index for the description search. icontains compiles to
            # UPPER(description) LIKE '%TERM%', which a B-tree index cannot serve,
            # so without this every search scans the whole table. The benefit is
            # on a large catalog; at the sample size Postgres still chooses a
            # sequential scan. Requires pg_trgm (migration 0002).
            GinIndex(
                OpClass(Upper("description"), name="gin_trgm_ops"),
                name="catalog_product_desc_trgm",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.sku})"
