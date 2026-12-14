import django_filters

from .models import Category, Product, Tag
from .querysets import TagMatch


class ProductFilter(django_filters.FilterSet):
    """Validates the parameters; the queries are on ProductQuerySet.

    A bad value (unknown id, tags_match=some) gets a 400 with the field error.
    Ignoring it would return more products than were asked for.
    """

    search = django_filters.CharFilter(
        max_length=200,
        help_text="Words that must all appear in the description (case-insensitive).",
    )
    category = django_filters.ModelMultipleChoiceFilter(
        queryset=Category.objects.all(),
        help_text="Category id. Repeat to match any of several categories.",
    )
    tags = django_filters.ModelMultipleChoiceFilter(
        queryset=Tag.objects.all(),
        help_text="Tag id. Repeat to filter by several tags.",
    )
    tags_match = django_filters.ChoiceFilter(
        choices=TagMatch.choices,
        empty_label=None,
        help_text="With several tags: 'any' (default) or 'all'.",
    )

    class Meta:
        model = Product
        fields = ["search", "category", "tags", "tags_match"]

    MULTI_VALUE_PARAMS = ("category", "tags")

    def __init__(self, data=None, *args, **kwargs):
        # An HTML form with nothing picked sends ?category=. Count it as unset,
        # not as an invalid id.
        if data is not None and hasattr(data, "getlist"):
            data = data.copy()
            for name in self.MULTI_VALUE_PARAMS:
                data.setlist(name, [value for value in data.getlist(name) if value.strip()])
        super().__init__(data, *args, **kwargs)

    def filter_queryset(self, queryset):
        data = self.form.cleaned_data
        # The form returns model instances; the queryset methods take ids.
        category_ids = [category.pk for category in data.get("category") or ()]
        tag_ids = [tag.pk for tag in data.get("tags") or ()]
        return (
            queryset.search(data.get("search"))
            .in_categories(category_ids)
            .with_tags(tag_ids, match=data.get("tags_match") or TagMatch.ANY)
        )
