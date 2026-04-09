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
        
        # Classical Pre-processor: map 3 tabular features to 16 for amplitude encoding
        self.fc_pre = nn.Sequential(
            nn.Linear(3, 8),
            nn.ReLU(),
            nn.Linear(8, 16)
        )
        
        weight_shapes = {"weights": (n_qubits,)}
        self.qlayer = qml.qnn.TorchLayer(quantum_circuit, weight_shapes)
        
        # Classical Post-processor
        self.fc = nn.Sequential(
            nn.Linear(n_qubits, 16),
            nn.ReLU(),
            nn.Linear(16, 3)  # Output: 3 classes (no_fault, load_change, line_outage)
        )

    def forward(self, x):
        x = self.fc_pre(x)
        x = x + 1e-5 # prevent exact zero vector
        x = self.qlayer(x)         # Output (batch, 4)
        x = self.fc(x)
        return x

if __name__ == "__main__":
    print("Initializing Q-Sentinel Hybrid Model...")
    model = QSentinelQNN()
    
    # Mock data: 3 features (Voltage, Angle, Fault_Location)
    dummy_input = torch.randn(2, 3)
    output = model(dummy_input)
    print(f"Model Output Probabilities: {output}")
