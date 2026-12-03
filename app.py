from pathlib import Path
import sqlite3

import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split


BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "Salary_cleaned.csv"
DB_PATH = BASE_DIR / "salary_insights.db"

app = Flask(__name__)


def load_data() -> pd.DataFrame:
    data = pd.read_csv(DATA_PATH)
    data.columns = [c.strip() for c in data.columns]
    expected = ["YearsExperience", "Salary"]
    if list(data.columns) != expected:
        raise ValueError(f"Expected columns: {expected}")
    data = data.apply(pd.to_numeric, errors="raise")
    if data.isnull().any().any() or not np.isfinite(data.to_numpy()).all():
        raise ValueError("Dataset contains missing or non-finite values.")
    if (data.YearsExperience < 0).any() or (data.Salary <= 0).any():
        raise ValueError("Experience and salary values are out of range.")
    return data


def setup_database(data: pd.DataFrame) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS salary_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            years_experience REAL NOT NULL,
            salary REAL NOT NULL
        )""")
        count = conn.execute("SELECT COUNT(*) FROM salary_records").fetchone()[0]
        if count == 0:
            conn.executemany(
                "INSERT INTO salary_records (years_experience, salary) VALUES (?, ?)",
                data.itertuples(index=False, name=None),
            )


DATA = load_data()
setup_database(DATA)
X = DATA[["YearsExperience"]]
y = DATA["Salary"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
MODEL = LinearRegression().fit(X_train, y_train)
TEST_PREDICTIONS = MODEL.predict(X_test)


def money(value: float) -> float:
    return round(float(value), 2)


def outlier_count(series: pd.Series) -> int:
    q1, q3 = series.quantile([0.25, 0.75])
    iqr = q3 - q1
    return int(((series < q1 - 1.5 * iqr) | (series > q3 + 1.5 * iqr)).sum())


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/api/overview")
def overview():
    correlation = float(DATA["YearsExperience"].corr(DATA["Salary"]))
    return jsonify({
        "rows": len(DATA),
        "features": 1,
        "missing": int(DATA.isnull().sum().sum()),
        "duplicates": int(DATA.duplicated().sum()),
        "outliers": outlier_count(DATA["Salary"]),
        "experience": {"min": float(DATA.YearsExperience.min()), "max": float(DATA.YearsExperience.max()), "mean": money(DATA.YearsExperience.mean())},
        "salary": {"min": money(DATA.Salary.min()), "max": money(DATA.Salary.max()), "mean": money(DATA.Salary.mean()), "median": money(DATA.Salary.median())},
        "correlation": round(correlation, 3),
        "model": {"slope": money(MODEL.coef_[0]), "intercept": money(MODEL.intercept_), "mae": money(mean_absolute_error(y_test, TEST_PREDICTIONS)), "r2": round(float(r2_score(y_test, TEST_PREDICTIONS)), 3), "train_rows": len(X_train), "test_rows": len(X_test)},
    })


@app.get("/api/data")
def data_points():
    rows = DATA.sort_values("YearsExperience").to_dict(orient="records")
    for row in rows:
        row["YearsExperience"] = float(row["YearsExperience"])
        row["Salary"] = money(row["Salary"])
        row["Predicted"] = money(MODEL.predict(pd.DataFrame({"YearsExperience": [row["YearsExperience"]]}))[0])
    return jsonify(rows)


@app.post("/api/predict")
def predict():
    payload = request.get_json(silent=True) or {}
    try:
        years = float(payload.get("years"))
        if not np.isfinite(years) or years < 0:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "Enter a finite, non-negative number of years."}), 400
    estimate = float(MODEL.predict(pd.DataFrame({"YearsExperience": [years]}))[0])
    in_range = bool(DATA.YearsExperience.min() <= years <= DATA.YearsExperience.max())
    return jsonify({"years": years, "prediction": money(estimate), "in_range": in_range, "range": [float(DATA.YearsExperience.min()), float(DATA.YearsExperience.max())]})


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "database": str(DB_PATH.name), "model": "LinearRegression"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
