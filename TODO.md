# Q-Sentinel Training Improvement TODO

## Status: In Progress


   - Remove fixed df.sample(5000, random_state=42)
   - Add 'frequency' to features list  
   - Replace random split with TimeSeriesSplit (sort by timestamp)
   - Set epochs=10
   - Ensure train metrics printed (loss/acc/precision/recall/f1/confusion)
### 3. [ ] Test: Run `python backend/train.py` → verify ~95-98% metrics, train/val gap
### 4. [ ] Add baseline LogisticRegression (voltage-only) → compare quantum model
### 5. [ ] Temporal test set (last 20%) → final eval

**Goal**: Realistic training (no data leakage), full dataset, print all metrics.

