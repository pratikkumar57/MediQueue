import numpy as np
from sklearn.linear_model import Ridge

# Synthetic baseline training data: [queue_ahead, avg_consult_mins, peak_hour_flag]
X_TRAIN = np.array([
    [1, 6, 0], [3, 6, 0], [6, 6, 1], [10, 6, 1],
    [2, 8, 0], [5, 8, 1], [8, 8, 1], [12, 8, 1],
    [1, 10, 0], [4, 10, 0], [7, 10, 1], [11, 10, 1],
    [2, 12, 0], [5, 12, 1], [9, 12, 1], [14, 12, 1],
], dtype=float)

# Target wait time in minutes
Y_TRAIN = np.array([
    7, 19, 43, 68,
    18, 45, 72, 108,
    12, 44, 79, 125,
    26, 68, 122, 185,
], dtype=float)

_MODEL = Ridge(alpha=1.0).fit(X_TRAIN, Y_TRAIN)


def predict_wait_minutes(queue_ahead: int, avg_mins: int, is_peak_hour: bool = False) -> int:
    features = np.array([[max(0, queue_ahead), max(1, avg_mins), 1.0 if is_peak_hour else 0.0]])
    raw_prediction = float(_MODEL.predict(features)[0])
    return max(avg_mins, int(round(raw_prediction)))
