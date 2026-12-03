# SalaryLens — End-to-End EDA & Prediction

SalaryLens turns the supplied `Salary_prediction.ipynb` and `Salary_cleaned.csv` into a complete capstone application.

## Features

- Dataset validation, missing-value and duplicate checks
- SQLite database seeded from the cleaned CSV
- Linear regression model trained with the notebook's 80/20 split and `random_state=42`
- Interactive EDA chart with actual salaries and fitted predictions
- Salary prediction API and responsive dashboard
- Model metrics: MAE, R², slope, intercept, train/test row counts

## Run locally

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000.

The app creates `salary_insights.db` on first run. The dataset is intentionally kept in `data/Salary_cleaned.csv` so the data lineage is visible and reproducible.

## Interpretation

The model estimates salary from years of experience only. The relationship is strongly positive in this small dataset, but the prediction is an association-based estimate—not a guarantee for an individual salary. The dataset does not specify a currency or pay period.
