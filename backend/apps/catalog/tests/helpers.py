from decimal import Decimal
from itertools import count

from apps.catalog.models import Category, Product, Tag

_sku_numbers = count(1)


def make_product(category: Category, *, name="Product", description="", price="1.00", tags=()):
    product = Product.objects.create(
        name=name,
        sku=f"TEST-{next(_sku_numbers):05d}",
        description=description,
        price=Decimal(price),
        category=category,
    )
    product.tags.set(tags)
    return product


class CatalogDataMixin:
    """A small catalog where each filter combination has a known answer.

    Product              Category  Tags                       Description mentions
    -------------------  --------  -------------------------  -----------------------
    THHN Copper Wire     Wire      copper, indoor, ul-listed  copper, indoor runs
    Direct Burial Cable  Wire      outdoor                    aluminum, outdoor
    PVC Conduit          Conduit   outdoor, ul-listed         outdoor runs
    EMT Conduit          Conduit   indoor                     indoor runs
    Weatherproof Box     Boxes     copper, outdoor, ul-listed copper, outdoor
    Old Work Box         Boxes     (none)                     drywall

    "THHN" and "Conduit" are only in names, so searching for them finds nothing.
    """

    @classmethod
    def setUpTestData(cls):
        cls.wire = Category.objects.create(name="Wire")
        cls.conduit = Category.objects.create(name="Conduit")
        cls.boxes = Category.objects.create(name="Boxes")

        cls.copper = Tag.objects.create(name="copper")
        cls.indoor = Tag.objects.create(name="indoor")
        cls.outdoor = Tag.objects.create(name="outdoor")
        cls.ul_listed = Tag.objects.create(name="ul-listed")

        cls.thhn = make_product(
            cls.wire,
            name="THHN Copper Wire",
            description="Solid copper building wire, 500 ft spool, for indoor runs.",
            price="129.00",
            tags=[cls.copper, cls.indoor, cls.ul_listed],
        )
        cls.burial = make_product(
            cls.wire,
            name="Direct Burial Cable",
            description="Aluminum direct burial cable rated for outdoor and underground use.",
            price="89.50",
            tags=[cls.outdoor],
        )
        cls.pvc = make_product(
            cls.conduit,
            name="PVC Conduit",
            description="Rigid PVC tube, 10 ft, sunlight resistant for outdoor runs.",
            price="8.25",
            tags=[cls.outdoor, cls.ul_listed],
        )
        cls.emt = make_product(
            cls.conduit,
            name="EMT Conduit",
            description="Galvanized steel electrical metallic tubing for indoor runs.",
            price="8.25",
            tags=[cls.indoor],
        )
        cls.weatherproof = make_product(
            cls.boxes,
            name="Weatherproof Box",
            description="Die-cast aluminum box with copper grounding screw, outdoor rated.",
            price="14.99",
            tags=[cls.copper, cls.outdoor, cls.ul_listed],
        )
        cls.old_work = make_product(
            cls.boxes,
            name="Old Work Box",
            description="Plastic box for mounting in existing drywall.",
            price="1.20",
        )
