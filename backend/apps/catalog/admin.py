from django.contrib import admin
from django.db.models import Count

from .models import Category, Product, Tag


class ProductCountMixin:
    """Sortable "Products" column, counted in the changelist query (no COUNT per row)."""

    # Django drops Meta.ordering once the query has a GROUP BY, which would leave
    # the autocomplete results unordered.
    ordering = ["name"]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_product_count=Count("products"))

    @admin.display(description="Products", ordering="_product_count")
    def product_count(self, obj):
        return obj._product_count


@admin.register(Category)
class CategoryAdmin(ProductCountMixin, admin.ModelAdmin):
    list_display = ["name", "product_count"]
    search_fields = ["name"]
    readonly_fields = ["created_at", "updated_at"]


@admin.register(Tag)
class TagAdmin(ProductCountMixin, admin.ModelAdmin):
    list_display = ["name", "product_count"]
    search_fields = ["name"]
    readonly_fields = ["created_at", "updated_at"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "sku", "category", "price", "tag_list"]
    list_filter = ["category", "tags"]
    search_fields = ["name", "sku", "description"]
    list_select_related = ["category"]
    autocomplete_fields = ["category", "tags"]
    readonly_fields = ["created_at", "updated_at"]
    fieldsets = [
        (None, {"fields": ["name", "sku", "category", "price", "description", "tags"]}),
        ("Timestamps", {"fields": ["created_at", "updated_at"], "classes": ["collapse"]}),
    ]

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("tags")

    @admin.display(description="Tags")
    def tag_list(self, obj):
        # .all() uses the prefetch from get_queryset; filtering here would query again.
        return ", ".join(tag.name for tag in obj.tags.all())
