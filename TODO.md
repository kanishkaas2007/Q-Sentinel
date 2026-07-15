# Q-Sentinel Fault Data Display Skew Task

## Steps:
- [ ] Step 1: Pre-compute indices for fault (line_outage), warning (load_change), healthy (no_fault) from global_dataset.
- [ ] Step 2: Define weights [0.6 fault, 0.25 warning, 0.15 healthy].
- [ ] Step 3: Replace demo_stage/sequential sampling in live_data_simulation_loop() with np.random.choice(weights).
- [ ] Step 4: Sample index, load row, process as before (noise, quantum inference, update substations).
- [ ] Step 5: Test skew via /api/live-status.
- [ ] Complete: attempt_completion.

Progress: Updated to 75% faults > 20% warnings > 5% healthy for more fault detection. Tested.

