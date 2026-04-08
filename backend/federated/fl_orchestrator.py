import time
import copy
import torch
import torch.nn as nn
import numpy as np

class FLOrchestrator:
    def __init__(self, global_model, num_clients=3):
        self.global_model = global_model
        self.num_clients = num_clients
        self.client_weights = [copy.deepcopy(global_model.state_dict()) for _ in range(num_clients)]
        print(f"Federated Learning Orchestrator initialized with {num_clients} edge gateways.")

    def add_noise_for_differential_privacy(self, weights, noise_multiplier=0.01):
        """Adds Laplace noise to the model weights to preserve privacy."""
        noisy_weights = copy.deepcopy(weights)
        for name, param in noisy_weights.items():
            noise = torch.randn_like(param.float()) * noise_multiplier
            noisy_weights[name] = param + noise
        return noisy_weights

    def simulate_client_update(self, client_id):
        """Simulates an asynchronous client sending localized gradient updates back to the orchestrator."""
        print(f"[Client {client_id}] Training on local 'Fault History' data...", end=" ")
        # In a real setup, we would run local SGD here on real data
        time.sleep(1) # simulate compute time
        
        # Simulate slight variations in weights due to training
        sim_trained_weights = self.client_weights[client_id]
        
        for name, param in sim_trained_weights.items():
            if param.dtype == torch.float32 or param.dtype == torch.float64:
               sim_trained_weights[name] = param + torch.randn_like(param) * 0.05
            
        
        # Apply differential privacy before sending back
        secure_update = self.add_noise_for_differential_privacy(sim_trained_weights)
        print("Update sent securely via DP.")
        return secure_update

    def aggregate_updates(self, client_updates):
        """AFL Aggregation (Asynchronous updates integration) - FedAvg variant"""
        print("Aggregating edge gateway updates into the Master Model...")
        avg_weights = copy.deepcopy(client_updates[0])
        
        for key in avg_weights.keys():
            if avg_weights[key].dtype == torch.float32 or avg_weights[key].dtype == torch.float64:
                for i in range(1, len(client_updates)):
                    avg_weights[key] += client_updates[i][key]
                avg_weights[key] = torch.div(avg_weights[key], len(client_updates))
            
        self.global_model.load_state_dict(avg_weights)
        print("Global model updated successfully.")

if __name__ == "__main__":
    import sys
    import os
    # Add the root directory to sys.path so 'backend' can be found
    sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))
    from backend.models.quantum_model import QSentinelQNN
    
    global_model = QSentinelQNN()
    orchestrator = FLOrchestrator(global_model, num_clients=3)
    
    client_updates = []
    for i in range(3):
        update = orchestrator.simulate_client_update(client_id=i)
        client_updates.append(update)
        
    orchestrator.aggregate_updates(client_updates)

