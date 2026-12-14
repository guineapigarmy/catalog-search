from django.db.models import Count
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.filters import OrderingFilter

from .filters import ProductFilter
from .models import Category, Product, Tag
from .serializers import CategorySerializer, ProductSerializer, TagSerializer


class StableOrderingFilter(OrderingFilter):
    """Appends pk to every ordering.

    Products with the same price can come back in any order, so without a tie
    breaker one could show up on two pages, or on none.
    """

    def get_ordering(self, request, queryset, view):
        ordering = list(super().get_ordering(request, queryset, view) or [])
        if not any(field.lstrip("-") in {"pk", "id"} for field in ordering):
            ordering.append("pk")
        return ordering


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Product.objects.for_listing()
    serializer_class = ProductSerializer
    filter_backends = [DjangoFilterBackend, StableOrderingFilter]
    filterset_class = ProductFilter
    ordering_fields = ["name", "price", "created_at"]
    ordering = ["name"]


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.annotate(product_count=Count("products")).order_by("name")
    serializer_class = CategorySerializer
    pagination_class = None


class TagViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Tag.objects.annotate(product_count=Count("products")).order_by("name")
    serializer_class = TagSerializer
    pagination_class = None
