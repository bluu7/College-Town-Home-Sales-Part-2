#!/usr/bin/env python3
"""Compute every number for graded questions Q1 to Q6 from the sales CSV.

Reads:  data/college_town_home_sales.csv   (never edited)
Writes: data/site_numbers.json

Run from the repository root:
    python3 scripts/compute_site_numbers.py

Needs pandas. The output is deterministic: running this again gives the same file.

Rules (from the project assignment):
- Valid price: sale_price from $10,000 to $5,000,000, inclusive.
- Campus area = the `university` column. City = city name (state is in its own column).
- Days on market = contract_date minus list_date, in days, only rows with both dates.
- Year and month come from sale_date.
- Median unless a question asks for the mean.
- listing_id is the key. Rows are never removed for sharing a street address.
- Ties are reported in full.
"""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "college_town_home_sales.csv"
OUT = ROOT / "data" / "site_numbers.json"

PRICE_MIN = 10_000
PRICE_MAX = 5_000_000
TAX_SHARE_MAX = 0.10  # Q6: keep tax amounts below 10% of the sale price


def load() -> pd.DataFrame:
    # Read identifiers and codes as text so leading zeros survive.
    text_cols = ["listing_id", "zipcode", "county_fips", "parcel_number"]
    df = pd.read_csv(SRC, dtype={c: str for c in text_cols})
    for col in ["list_date", "contract_date", "sale_date"]:
        df[col] = pd.to_datetime(df[col], format="%Y-%m-%d")
    df["valid_price"] = df["sale_price"].between(PRICE_MIN, PRICE_MAX)
    # City means city and state together, e.g. "Champaign, IL".
    df["city"] = df["city"] + ", " + df["state"]
    return df


def money(value: float) -> int:
    return int(round(float(value)))


def one_decimal(value: float) -> float:
    return round(float(value), 1)


def q1_median_price_by_city(df: pd.DataFrame) -> dict:
    valid = df[df["valid_price"]]
    grouped = valid.groupby("city")["sale_price"].agg(["median", "count"])
    top_value = grouped["median"].max()
    rows = [
        {"city": city, "median_price": money(r["median"]), "sales": int(r["count"])}
        for city, r in grouped.sort_values("median", ascending=False).iterrows()
    ]
    return {
        "rule": "valid price rows only",
        "highest_median_cities": sorted(grouped.index[grouped["median"] == top_value].tolist()),
        "rows": rows,
    }


def q2_mean_above_median_by_city(df: pd.DataFrame) -> dict:
    grouped = df.groupby("city")["sale_price"].agg(["mean", "median", "count"])
    grouped["gap_pct"] = (grouped["mean"] - grouped["median"]) / grouped["median"] * 100
    top_value = grouped["gap_pct"].max()
    rows = [
        {
            "city": city,
            "mean_price": money(r["mean"]),
            "median_price": money(r["median"]),
            "gap_pct": one_decimal(r["gap_pct"]),
            "sales": int(r["count"]),
        }
        for city, r in grouped.sort_values("gap_pct", ascending=False).iterrows()
    ]
    # What drives the gap in the top city: the largest single sales.
    top_city = grouped["gap_pct"].idxmax()
    prices = df.loc[df["city"] == top_city, "sale_price"]
    big = prices[prices >= 1_000_000]
    drivers = {
        "city": top_city,
        "largest_sale": money(prices.max()),
        "mean_without_largest_sale": money(prices.drop(prices.idxmax()).mean()),
        "sales_at_or_above_1m": int(len(big)),
        "share_of_sales_at_or_above_1m_pct": one_decimal(len(big) / len(prices) * 100),
        "share_of_dollars_from_sales_at_or_above_1m_pct": one_decimal(big.sum() / prices.sum() * 100),
    }
    return {
        "rule": "all rows, no price rule",
        "largest_gap_cities": sorted(grouped.index[grouped["gap_pct"] == top_value].tolist()),
        "top_city_drivers": drivers,
        "rows": rows,
    }


def q3_rank_changes(df: pd.DataFrame) -> dict:
    all_mean = df.groupby("city")["sale_price"].mean()
    valid_mean = df[df["valid_price"]].groupby("city")["sale_price"].mean()
    cities = all_mean.index.intersection(valid_mean.index)
    all_rank = all_mean[cities].rank(ascending=False, method="min").astype(int)
    valid_rank = valid_mean[cities].rank(ascending=False, method="min").astype(int)
    rows = []
    for city in all_mean[cities].sort_values(ascending=False).index:
        change = int(all_rank[city] - valid_rank[city])
        rows.append(
            {
                "city": city,
                "mean_all_rows": money(all_mean[city]),
                "rank_all_rows": int(all_rank[city]),
                "mean_valid_price": money(valid_mean[city]),
                "rank_valid_price": int(valid_rank[city]),
                "rank_change": change,
            }
        )
    changed = [r for r in rows if r["rank_change"] != 0]
    return {
        "rule": "mean sale price, all rows vs valid-price rows; rank 1 = highest mean",
        "cities_that_change_rank": [
            {"city": r["city"], "positions": abs(r["rank_change"])} for r in changed
        ],
        "rows": rows,
    }


def q4_campus_price_change(df: pd.DataFrame) -> dict:
    valid = df[df["valid_price"]].copy()
    valid["year"] = valid["sale_date"].dt.year
    years = valid[valid["year"].isin([2024, 2025])]
    medians = years.groupby(["university", "year"])["sale_price"].median().unstack("year")
    medians = medians.dropna(subset=[2024, 2025])
    medians["pct_change"] = (medians[2025] - medians[2024]) / medians[2024] * 100
    rows = [
        {
            "campus": campus,
            "median_2024": money(r[2024]),
            "median_2025": money(r[2025]),
            "pct_change": one_decimal(r["pct_change"]),
        }
        for campus, r in medians.sort_values("pct_change", ascending=False).iterrows()
    ]
    increases = [r for r in rows if r["pct_change"] > 0]
    decreases = [r for r in rows if r["pct_change"] < 0]
    return {
        "rule": "median valid-price sale, by sale_date year; percent change 2024 to 2025",
        "largest_increase": increases[0]["campus"] if increases else None,
        "decreases": [r["campus"] for r in decreases],
        "rows": rows,
    }


def days_on_market(df: pd.DataFrame) -> pd.Series:
    return (df["contract_date"] - df["list_date"]).dt.days


def q5_median_days_on_market(df: pd.DataFrame) -> dict:
    valid = df[df["valid_price"]].copy()
    valid["dom"] = days_on_market(valid)
    valid = valid.dropna(subset=["dom"])
    negative_rows = int((valid["dom"] < 0).sum())
    grouped = valid.groupby("university")["dom"].agg(["median", "count"])
    slowest = grouped["median"].max()
    fastest = grouped["median"].min()
    rows = [
        {"campus": campus, "median_days": one_decimal(r["median"]), "sales": int(r["count"])}
        for campus, r in grouped.sort_values("median", ascending=False).iterrows()
    ]
    return {
        "rule": "valid-price rows with both list_date and contract_date",
        "negative_days_rows_in_data": negative_rows,
        "slowest_campuses": sorted(grouped.index[grouped["median"] == slowest].tolist()),
        "fastest_campuses": sorted(grouped.index[grouped["median"] == fastest].tolist()),
        "rows": rows,
    }


def q6_tax_share_by_campus(df: pd.DataFrame) -> dict:
    tax = df["tax_annual_amount"]
    keep = (
        df["valid_price"]
        & tax.notna()
        & (tax > 0)
        & (tax < TAX_SHARE_MAX * df["sale_price"])
    )
    kept = df[keep]
    grouped = kept.groupby("university").agg(
        tax_sum=("tax_annual_amount", "sum"),
        price_sum=("sale_price", "sum"),
        sales=("sale_price", "count"),
    )
    grouped["tax_share_pct"] = grouped["tax_sum"] / grouped["price_sum"] * 100
    highest = grouped["tax_share_pct"].max()
    lowest = grouped["tax_share_pct"].min()
    rows = [
        {
            "campus": campus,
            "tax_share_pct": one_decimal(r["tax_share_pct"]),
            "sales_used": int(r["sales"]),
        }
        for campus, r in grouped.sort_values("tax_share_pct", ascending=False).iterrows()
    ]
    return {
        "rule": (
            "valid-price rows with 0 < tax_annual_amount < 10% of sale_price; "
            "total tax divided by total sale price, over the same rows"
        ),
        "highest_tax_burden": sorted(grouped.index[grouped["tax_share_pct"] == highest].tolist()),
        "lowest_tax_burden": sorted(grouped.index[grouped["tax_share_pct"] == lowest].tolist()),
        "rows": rows,
    }


def methods_counts(df: pd.DataFrame) -> dict:
    """Counts shown in the Data and methods section."""
    price = df["sale_price"]
    has_both = df["list_date"].notna() & df["contract_date"].notna()
    return {
        "total_rows": int(len(df)),
        "below_min_price": int((price < PRICE_MIN).sum()),
        "above_max_price": int((price > PRICE_MAX).sum()),
        "valid_price_rows": int(df["valid_price"].sum()),
        "days_on_market_rows": int(has_both.sum()),
        "missing_list_date": int(df["list_date"].isna().sum()),
        "missing_contract_date": int(df["contract_date"].isna().sum()),
        "missing_sale_date": int(df["sale_date"].isna().sum()),
        "cities": int(df["city"].nunique()),
        "campus_areas": int(df["university"].nunique()),
    }


def map_places(df: pd.DataFrame) -> dict:
    # Each city's point is the median latitude and longitude of its rows.
    # Sales and median price use valid-price rows only, as in Q1.
    valid = df[df["valid_price"]]
    prices = valid.groupby("city")["sale_price"].agg(["median", "count"])
    places = df.groupby("city")[["latitude", "longitude"]].median()
    rows = [
        {
            "city": city,
            "latitude": round(float(places.loc[city, "latitude"]), 4),
            "longitude": round(float(places.loc[city, "longitude"]), 4),
            "median_price": money(prices.loc[city, "median"]),
            "sales": int(prices.loc[city, "count"]),
        }
        for city in sorted(prices.index)
    ]
    return {
        "rule": "location is the median latitude and longitude of all rows in the city; sales and median price use valid-price rows",
        "rows": rows,
    }


def p1_days_on_market_blanks(df: pd.DataFrame) -> dict:
    # Warning 1 in docs/data_description_sheet.md: days on market needs both dates,
    # and a blank is not zero. Days come from days_on_market(), which needs both dates.
    days = days_on_market(df)
    no_list = df["list_date"].isna()
    rows = []
    for city, group in df.groupby("city"):
        idx = group.index
        city_days = days.loc[idx]
        rows.append({
            "city": city,
            "sales": int(len(idx)),
            "no_list_date_sales": int(no_list.loc[idx].sum()),
            "no_list_date_share_pct": one_decimal(100 * no_list.loc[idx].mean()),
            "median_days_listed": one_decimal(city_days.median()),
            "median_days_if_blank_as_zero": one_decimal(city_days.fillna(0).median()),
        })
    rows.sort(key=lambda r: (-r["no_list_date_share_pct"], r["city"]))
    return {
        "rule": "days on market is contract date minus list date, only where both dates are present; blanks are left out, never counted as zero",
        "total_rows": int(len(df)),
        "no_list_date_sales": int(no_list.sum()),
        "both_dates_sales": int(days.notna().sum()),
        "median_days": one_decimal(days.median()),
        "over_one_year_sales": int((days > 365).sum()),
        "rows": rows,
    }


def p1_campus_effect(df: pd.DataFrame) -> dict:
    # How the blank-date rule changes the Q5 answer: the same valid-price sales,
    # once with blanks left out (as Q5 does) and once with blanks counted as zero.
    valid = df[df["valid_price"]]
    days = days_on_market(valid)
    listed = days.groupby(valid["university"]).median()
    as_zero = days.fillna(0).groupby(valid["university"]).median()

    def names_at(series, value):
        return sorted(series[series == value].index.tolist())

    fast_listed, slow_listed = listed.min(), listed.max()
    fast_zero, slow_zero = as_zero.min(), as_zero.max()
    return {
        "rule": "valid-price sales; campus medians of days on market, with blanks left out (as Q5) and with blanks counted as zero",
        "fastest_listed": names_at(listed, fast_listed),
        "fastest_listed_days": one_decimal(fast_listed),
        "slowest_listed": names_at(listed, slow_listed),
        "slowest_listed_days": one_decimal(slow_listed),
        "fastest_if_zero": names_at(as_zero, fast_zero),
        "fastest_if_zero_days": one_decimal(fast_zero),
        "slowest_if_zero": names_at(as_zero, slow_zero),
        "slowest_if_zero_days": one_decimal(slow_zero),
    }


def main() -> None:
    df = load()
    result = {
        "source": "data/college_town_home_sales.csv",
        "price_rule": {"min": PRICE_MIN, "max": PRICE_MAX, "inclusive": True},
        "total_rows": int(len(df)),
        "valid_price_rows": int(df["valid_price"].sum()),
        "methods": methods_counts(df),
        "Q1": q1_median_price_by_city(df),
        "Q2": q2_mean_above_median_by_city(df),
        "Q3": q3_rank_changes(df),
        "Q4": q4_campus_price_change(df),
        "Q5": q5_median_days_on_market(df),
        "Q6": q6_tax_share_by_campus(df),
        "Map": map_places(df),
        "P1": p1_days_on_market_blanks(df),
        "P1_campus": p1_campus_effect(df),
    }
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
