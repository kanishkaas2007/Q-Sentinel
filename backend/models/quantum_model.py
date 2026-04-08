import torch
import torch.nn as nn
import torch.optim as optim
import pennylane as qml
import numpy as np

# Hybrid Quantum-Classical Architecture for Q-Sentinel
# Contains a Classical Pre-processor and a Quantum Core

n_qubits = 4
dev = qml.device("default.qubit", wires=n_qubits)

@qml.qnode(dev)
def quantum_circuit(inputs, weights):
    # Amplitude Encoding for 2^n features using n qubits
    # Requires inputs to be normalized of size 2^n = 16
    qml.AmplitudeEmbedding(features=inputs, wires=range(n_qubits), normalize=True)
    
    # Series of Hadamard and CNOT gates to create entanglement
    for i in range(n_qubits):
        qml.Hadamard(wires=i)
        
    for i in range(n_qubits - 1):
        qml.CNOT(wires=[i, i+1])
        
    # Parameterized rotation gates
    for i in range(n_qubits):
        qml.RY(weights[i], wires=i)
        
    return [qml.expval(qml.PauliZ(i)) for i in range(n_qubits)]

class QSentinelQNN(nn.Module):
    def __init__(self):
        super(QSentinelQNN, self).__init__()
        
        # Classical Pre-processor: 1D-Conv Layer to reduce signal noise
        # Assuming input shape is (batch_size, 1, 64) -> 64 raw samples (Voltage/Current/Phase)
        self.conv = nn.Sequential(
            nn.Conv1d(in_channels=1, out_channels=4, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool1d(kernel_size=2),  # Output size: 32
            nn.Conv1d(in_channels=4, out_channels=1, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool1d(kernel_size=2)   # Output size: 16 (fits 4 qubits amplitude encoding)
        )
        
        weight_shapes = {"weights": (n_qubits,)}
        self.qlayer = qml.qnn.TorchLayer(quantum_circuit, weight_shapes)
        
        # Classical Post-processor
        self.fc = nn.Sequential(
            nn.Linear(n_qubits, 16),
            nn.ReLU(),
            nn.Linear(16, 4),  # Output: 4 classes (Normal, Soft Fault, Hard Fault, Noise)
            nn.Softmax(dim=1)
        )

    def forward(self, x):
        x = self.conv(x)
        x = x.view(x.size(0), -1)  # Flatten to (batch, 16)
        x = self.qlayer(x)         # Output (batch, 4)
        x = self.fc(x)
        return x

if __name__ == "__main__":
    print("Initializing Q-Sentinel Hybrid Model...")
    model = QSentinelQNN()
    
    # Mock data: 1 channel, 64 time samples
    dummy_input = torch.randn(2, 1, 64)
    output = model(dummy_input)
    print(f"Model Output Probabilities: {output}")
