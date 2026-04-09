import torch
import torch.nn as nn
import torch.optim as optim
import torch.utils.data as data
import numpy as np
import os
import sys

# Add backend directory to module search path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from models.quantum_model import QSentinelQNN

# 1. Process Grid Dataset
def load_grid_data(filepath):
    print(f"Loading grid data from {filepath}...")
    import pandas as pd
    from sklearn.preprocessing import StandardScaler
    
    df = pd.read_csv(filepath)
    df = df.sample(n=5000, random_state=42) # Extremely small subset for immediate live-training demo!
    # Map target classes to integers
    # 'no_fault': 0, 'load_change': 1, 'line_outage': 2
    df['fault'] = df['fault'].map({'no_fault': 0, 'load_change': 1, 'line_outage': 2})
    df.fillna(0, inplace=True)
    
    features = ['voltage', 'angle', 'node_id']
    X = df[features].values
    y = df['fault'].values
    
    scaler = StandardScaler()
    X = scaler.fit_transform(X)
    
    # Select a subset for faster training if needed or use all
    X_tensor = torch.tensor(X, dtype=torch.float32)
    y_tensor = torch.tensor(y, dtype=torch.long)
    
    return X_tensor, y_tensor

def train_model():
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    dataset_path = os.path.join(BASE_DIR, '..', 'pmu_advanced_dataset.csv')
    
    X_train, y_train = load_grid_data(dataset_path)
    
    dataset = data.TensorDataset(X_train, y_train)
    dataloader = data.DataLoader(dataset, batch_size=64, shuffle=True)
    
    print("Initializing Quantum Model for training...")
    model = QSentinelQNN()
    
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=0.01)
    
    epochs = 1 # Keeping it microscopic for demo purposes on a large dataset
    print(f"Starting training for {epochs} epochs on {len(X_train)} samples...")
    
    for epoch in range(epochs):
        epoch_loss = 0.0
        correct = 0
        total = 0
        
        for i, (inputs, labels) in enumerate(dataloader):
            optimizer.zero_grad()
            
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            
            loss.backward()
            optimizer.step()
            
            epoch_loss += loss.item()
            _, predicted = torch.max(outputs.data, 1)
            total += labels.size(0)
            correct += (predicted == labels).sum().item()
            
            if i % 100 == 0:
                print(f"  Batch {i}/{len(dataloader)}... Loss: {loss.item():.4f}")
            
        accuracy = 100 * correct / total
        print(f"Epoch {epoch+1}/{epochs} - Loss: {epoch_loss/len(dataloader):.4f} - Accuracy: {accuracy:.2f}%")
        
    print("Training finished.")
    
    # Save the model
    save_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "q_sentinel_model.pth")
    torch.save(model.state_dict(), save_path)
    print(f"Model saved to {save_path}")

if __name__ == "__main__":
    train_model()
