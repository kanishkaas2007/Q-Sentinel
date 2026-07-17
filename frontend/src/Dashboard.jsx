import React, { useState, useEffect } from 'react';
import { Activity, Cpu, Network, Zap, Waves, Settings2, BarChart2, Shield, Globe, Lock, AlertTriangle, CloudRain, Clock, Target, Play } from 'lucide-react';

const API_BASE_URL = import.meta.env.PROD
  ? 'https://q-sentinel-backend-code-95nc.onrender.com'
  : 'http://localhost:8000';

const DEFAULT_CIRCUIT_CONFIG = {
  n_qubits: 4
};

const createFallbackQuantumTrace = (nQubits) => ({
  source: 'idle',
  raw_input: {
    voltage: null,
    angle: null,
    location: null
  },
  scaled_input: [0, 0, 0],
  dominant_basis_states: [],
  wire_details: Array.from({ length: nQubits }, (_, index) => ({
    index,
    amp_one_probability: 0.5,
    rotation: 0.0,
    measurement_z: 0.0
  })),
  class_probabilities: {},
  predicted_class: 'Awaiting live input',
  confidence: 0
});

const formatMetric = (value, digits = 2) => (
  typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '--'
);

const formatSignedMetric = (value, digits = 2) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '--';
  }

  return `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const getMeasurementColor = (measurement) => {
  if (measurement >= 0.3) return '#22c55e';
  if (measurement <= -0.3) return '#ef4444';
  return '#f59e0b';
};

const getCircuitGateStyle = (variant) => {
  const baseStyle = {
    width: '56px',
    height: '40px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: '2px',
    fontSize: '12px',
    fontWeight: 'bold',
    letterSpacing: '0.4px',
    position: 'relative',
    zIndex: 1,
    backdropFilter: 'blur(8px)'
  };

  if (variant === 'embedding') {
    return {
      ...baseStyle,
      background: 'rgba(14,165,233,0.18)',
      border: '1px solid #38bdf8',
      color: '#e0f2fe'
    };
  }

  if (variant === 'hadamard') {
    return {
      ...baseStyle,
      background: 'rgba(59,130,246,0.2)',
      border: '1px solid var(--accent-color)',
      color: 'white'
    };
  }

  if (variant === 'rotation') {
    return {
      ...baseStyle,
      background: 'rgba(168,85,247,0.2)',
      border: '1px solid #a855f7',
      color: 'white'
    };
  }

  return {
    ...baseStyle,
    background: 'rgba(34,197,94,0.18)',
    border: '1px solid #22c55e',
    color: '#dcfce7'
  };
};

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('topology'); // 'topology', 'output', 'federated'
  const [focusedNode, setFocusedNode] = useState(null); // Node drill-down view
  const [gridData, setGridData] = useState({
    suggested_action: 'Awaiting signal input...',
    latency: '-'
  });

  const [liveData, setLiveData] = useState({
    status: 'Ready',
    suggested_action: 'Monitoring real-time telemetry...',
    latency: '-',
    substations: {
      "Urban Load Center": { state: "Ready" },
      "Primary Substation": { state: "Ready" },
      "Rural Load Center": { state: "Ready" }
    }
  });

  const [backendError, setBackendError] = useState(null);

  const [datasetLog, setDatasetLog] = useState([]);
  const [historyData, setHistoryData] = useState([
    { time: 'T-16s', UrbanV: 230, PrimaryV: 230, RuralV: 230 },
    { time: 'T-08s', UrbanV: 230, PrimaryV: 230, RuralV: 230 }
  ]);
  const [circuitConfig, setCircuitConfig] = useState(DEFAULT_CIRCUIT_CONFIG);
  const [circuitTrace, setCircuitTrace] = useState(createFallbackQuantumTrace(DEFAULT_CIRCUIT_CONFIG.n_qubits));

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/live-status`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        setLiveData(data);
        setBackendError(null);
        if (data.quantum_trace) {
          setCircuitTrace(data.quantum_trace);
        }

        // Capture whatever node was updated and log it pseudo-sequentially
        const faultyNodeEntry = Object.entries(data.substations).find(([_, n]) => n.state !== 'Healthy');
        if (faultyNodeEntry) {
          const [name, node] = faultyNodeEntry;
          setDatasetLog(prev => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] READING ROW... Voltage: ${node.latest_readings?.voltage?.toFixed(2)}, Angle: ${node.latest_readings?.angle?.toFixed(1)}, Loc: ${node.latest_readings?.location}. PROCESSED -> ${node.state}. [AI Inference]: ${node.latest_readings?.ai_layman_explanation}`
          ].slice(-50)); // Keep last 50 lines
        } else {
          setDatasetLog(prev => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] READING ROW... Nominal Grid Variables. PROCESSED -> Healthy.`
          ].slice(-50));
        }

        if (data.status !== 'Ready') {
          setHistoryData(prev => [
            ...prev,
            {
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              UrbanV: data.substations['Urban Load Center']?.latest_readings?.voltage || 230,
              PrimaryV: data.substations['Primary Substation']?.latest_readings?.voltage || 230,
              RuralV: data.substations['Rural Load Center']?.latest_readings?.voltage || 230,
            }
          ].slice(-15));
        }

      } catch (e) {
        console.error("Live Status Polling Error", e);
        setBackendError(`Backend unreachable: ${e.message || e}`);
        setLiveData(prev => ({
          ...prev,
          status: 'Disconnected',
          suggested_action: 'Unable to connect to backend API.',
          latency: '-'
        }));
      }
    }, 8000); // 8 second fetch matches backend
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const loadQuantumConfig = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/quantum-config`);
        if (!response.ok) {
          throw new Error(`Unable to load quantum config (${response.status})`);
        }

        const config = await response.json();
        if (!isCancelled && Number.isInteger(config.n_qubits) && config.n_qubits > 0) {
          setCircuitConfig({ n_qubits: config.n_qubits });
        }
      } catch (error) {
        console.error('Quantum config fetch error', error);
      }
    };

    loadQuantumConfig();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    setCircuitTrace((previousTrace) => {
      if (previousTrace?.wire_details?.length === circuitConfig.n_qubits) {
        return previousTrace;
      }

      return createFallbackQuantumTrace(circuitConfig.n_qubits);
    });
  }, [circuitConfig.n_qubits]);

  const [benchmarkData, setBenchmarkData] = useState(null);

  useEffect(() => {
    if (activeTab === 'benchmark' && !benchmarkData) {
      fetch(`${API_BASE_URL}/api/benchmark`).then(r => r.json()).then(setBenchmarkData).catch(console.error);
    }
  }, [activeTab]);

  const [isLoading, setIsLoading] = useState(false);

  // Dynamic Signal Inputs
  const [signalParams, setSignalParams] = useState({
    voltage: 1.0,
    angle: 0.0,
    location: 50,
  });

  const generateSignal = () => {
    return [
      parseFloat(signalParams.voltage),
      parseFloat(signalParams.angle),
      parseFloat(signalParams.location)
    ];
  };

  const analyzeDynamicSignal = async () => {
    setIsLoading(true);
    const data = generateSignal();
    const faultType = 'manual';

    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze-signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, faultType })
      });
      const result = await response.json();
      if (result.probabilities) {
        setGridData(result);
        if (result.quantum_trace) {
          setCircuitTrace(result.quantum_trace);
        }
        setActiveTab('output'); // Automatically flip to the output tab once done
      } else {
        console.error(result.error);
      }
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
  };

  const getStatusColor = (status) => {
    if (status === 'Healthy') return 'var(--success-color)';
    if (status === 'Warning') return 'var(--warning-color)';
    if (status === 'Ready') return 'var(--accent-color)';
    if (status === 'Notice') return 'var(--warning-color)';
    return 'var(--danger-color)';
  };

  const getProbabilityColor = (key) => {
    if (key.includes('Normal') || key.includes('Healthy')) {
      return 'var(--success-color)';
    }
    if (key.includes('Load Change') || key.includes('Warning') || key.includes('Soft Fault')) {
      return 'var(--warning-color)';
    }
    if (key.includes('Line Outage') || key.includes('Critical') || key.includes('Hard Fault')) {
      return 'var(--danger-color)';
    }
    // Default / Noise
    return 'var(--accent-color)';
  };

  const circuitWireIndices = Array.from({ length: circuitConfig.n_qubits }, (_, index) => index);
  const entanglementColumns = Array.from({ length: Math.max(circuitConfig.n_qubits - 1, 0) }, (_, index) => index);
  const circuitTrackColumns = 4 + entanglementColumns.length;
  const entanglementSummary = entanglementColumns.length > 0
    ? circuitWireIndices.map((wireIndex) => `q${wireIndex}`).join(' -> ')
    : 'Single-wire circuit';
  const wireDetails = circuitTrace?.wire_details?.length === circuitConfig.n_qubits
    ? circuitTrace.wire_details
    : createFallbackQuantumTrace(circuitConfig.n_qubits).wire_details;
  const dominantBasisStates = circuitTrace?.dominant_basis_states ?? [];
  const classProbabilityEntries = Object.entries(circuitTrace?.class_probabilities ?? {});

  return (
    <>
      <header className="header" style={{ gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginRight: '50px', flexShrink: 0 }}>
          <Zap className="logo-bolt" color="var(--accent-color)" size={42} />
          <h1 className="title-glow" style={{ fontSize: '32px' }}>Q-Sentinel</h1>
        </div>

        <div className="nav-tabs" style={{ flexWrap: 'wrap' }}>
          <button
            className={`nav-tab ${activeTab === 'topology' ? 'active' : ''}`}
            onClick={() => setActiveTab('topology')}
          >
            <Globe size={16} /> Grid Command Center
          </button>

          <button
            className={`nav-tab ${activeTab === 'stream' ? 'active' : ''}`}
            onClick={() => setActiveTab('stream')}
          >
            <Settings2 size={16} /> Dataset Processor
          </button>
          <button
            className={`nav-tab ${activeTab === 'circuit' ? 'active' : ''}`}
            onClick={() => setActiveTab('circuit')}
          >
            <Cpu size={16} /> Quantum Circuit
          </button>
        </div>

      </header>

      <main className="dashboard-container">




        {/* Topology Module - Grid Command Center */}
        {activeTab === 'topology' && !focusedNode && backendError && (
          <div style={{ height: '600px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: 'rgba(54,18,18,0.85)', border: '1px solid rgba(255,90,90,0.25)', borderRadius: '15px', backdropFilter: 'blur(10px)' }}>
            <AlertTriangle size={64} color="#fb7185" style={{ marginBottom: '20px' }} />
            <h3 style={{ fontSize: '26px', fontWeight: 'bold', color: '#fda4af' }}>Connection Failure</h3>
            <p style={{ color: '#f8d7da', marginTop: '15px', fontSize: '16px', maxWidth: '520px', textAlign: 'center' }}>{backendError}</p>
            <p style={{ color: '#f8d7da', marginTop: '10px', fontSize: '14px' }}>Start the backend server on port 8000 and reload the dashboard.</p>
          </div>
        )}

        {activeTab === 'topology' && !focusedNode && !backendError && liveData.status === 'Ready' && (
          <div style={{ height: '600px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '15px', backdropFilter: 'blur(10px)' }}>
            <Activity size={64} color="var(--accent-color)" className="animate-pulse" style={{ marginBottom: '25px', filter: 'drop-shadow(0 0 15px var(--accent-color))' }} />
            <h3 style={{ fontSize: '26px', fontWeight: 'bold', letterSpacing: '1px' }}>Synchronizing Quantum Network</h3>
            <p style={{ color: 'var(--text-secondary)', marginTop: '15px', fontSize: '16px' }}>Connecting to Grid Telemetry Stream...</p>
            <div style={{ marginTop: '30px', display: 'flex', gap: '10px' }}>
              <div className="animate-pulse" style={{ width: '10px', height: '10px', background: 'var(--accent-color)', borderRadius: '50%', animationDelay: '0s' }}></div>
              <div className="animate-pulse" style={{ width: '10px', height: '10px', background: 'var(--accent-color)', borderRadius: '50%', animationDelay: '0.2s' }}></div>
              <div className="animate-pulse" style={{ width: '10px', height: '10px', background: 'var(--accent-color)', borderRadius: '50%', animationDelay: '0.4s' }}></div>
            </div>
          </div>
        )}

        {activeTab === 'topology' && !focusedNode && liveData.status !== 'Ready' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '22px' }}>Real-Time Grid Analysis & Fault Localization</h3>
                <Globe color="var(--accent-color)" size={28} />
              </div>

              <div className="topology-grid">

                {/* Left Panel: Real-time Analysis Breakdown matching the prompt exactly */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: `4px solid ${getStatusColor(liveData.status)}` }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>1. Fault Detection</p>
                    <p style={{ fontSize: '18px', fontWeight: 'bold', color: getStatusColor(liveData.status) }}>{liveData.status === 'Ready' ? 'Monitoring Live Data...' : liveData.status}</p>
                  </div>

                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: `4px solid ${liveData.status === 'Ready' ? 'var(--accent-color)' : (liveData.status.includes('Fault') ? 'var(--danger-color)' : 'var(--success-color)')}` }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>2. Fault Location</p>
                    <p style={{ fontSize: '18px', fontWeight: 'bold' }}>
                      {Object.entries(liveData.substations).filter(([_, v]) => v.state === 'Critical Fault' || v.state === 'Warning' || v.state === 'Fault Detected').map(([k]) => k).join(', ') || (liveData.status === 'Ready' ? 'Loading Topology...' : 'All Nodes Healthy')}
                    </p>
                  </div>

                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: '4px solid var(--accent-color)' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>3. Real-Time Grid Dataset Explainer</p>

                    {/* Live Layman reading logic */}
                    {Object.entries(liveData.substations).map(([name, node]) => node.latest_readings && (
                      <div
                        key={name}
                        onClick={() => setFocusedNode(name)}
                        style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '8px', marginBottom: '10px', cursor: 'pointer', transition: '0.2s', border: '1px solid transparent' }}
                        onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--accent-color)'}
                        onMouseOut={(e) => e.currentTarget.style.borderColor = 'transparent'}
                        title="Click to drill down and open isolated sector map!"
                      >
                        <strong>{name}</strong>
                        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '5px' }}>
                          Data: [Voltage: {node.latest_readings.voltage.toFixed(2)}v | Phase Angle: {node.latest_readings.angle.toFixed(1)}° | Location: {node.latest_readings.location}]
                        </div>
                        <p style={{ fontSize: '14px', color: getStatusColor(node.state), marginTop: '8px', lineHeight: '1.4' }}>
                          {node.latest_readings.ai_layman_explanation}
                        </p>
                      </div>
                    ))}

                    <p style={{ fontSize: '16px', fontWeight: '500', marginTop: '15px' }}>{liveData.suggested_action}</p>

                  </div>
                </div>

                {/* Right Panel: Interactive Visual Map */}
                <div style={{ height: '400px', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '15px', position: 'relative', overflow: 'hidden' }}>

                  {/* Map Labels */}
                  <div style={{ position: 'absolute', top: '15px', left: '20px', display: 'flex', gap: '15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <div style={{ width: '10px', height: '10px', background: 'var(--success-color)', borderRadius: '50%' }}></div>
                      <span style={{ fontSize: '12px' }}>Healthy</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <div style={{ width: '10px', height: '10px', background: 'var(--warning-color)', borderRadius: '50%' }}></div>
                      <span style={{ fontSize: '12px' }}>Warning</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <div style={{ width: '10px', height: '10px', background: 'var(--danger-color)', borderRadius: '50%' }}></div>
                      <span style={{ fontSize: '12px' }}>Fault Identified</span>
                    </div>
                  </div>

                  {/* Quick Response Time Metric */}
                  <div style={{ position: 'absolute', top: '15px', right: '20px', background: 'rgba(255,255,255,0.05)', padding: '5px 10px', borderRadius: '5px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>System Response Time: </span>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--accent-color)' }}>{liveData.latency !== '-' ? liveData.latency : '0 ms'}</span>
                  </div>

                  {/* Substation Nodes */}
                  <div style={{ position: 'absolute', top: '25%', left: '15%', transform: 'translate(-50%, -50%)', textAlign: 'center', cursor: 'pointer', transition: '0.2s', padding: '10px', borderRadius: '10px' }}>
                    <div style={{ width: '20px', height: '20px', background: getStatusColor(liveData.substations['Urban Load Center']?.state), borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 15px ${getStatusColor(liveData.substations['Urban Load Center']?.state)}` }}></div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '8px' }}>Urban Load Center</p>
                  </div>

                  <div style={{ position: 'absolute', top: '55%', left: '45%', textAlign: 'center', transform: 'translate(-50%, -50%)', cursor: 'pointer', zIndex: 10, padding: '10px', borderRadius: '10px', background: liveData.substations['Primary Substation']?.state === 'Critical Fault' ? 'rgba(255,50,50,0.1)' : 'transparent' }}>
                    <div className={liveData.substations['Primary Substation']?.state === 'Critical Fault' ? 'animate-pulse' : ''} style={{ width: '28px', height: '28px', background: getStatusColor(liveData.substations['Primary Substation']?.state), borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 25px ${getStatusColor(liveData.substations['Primary Substation']?.state)}` }}></div>
                    <p style={{ color: 'white', fontSize: '15px', marginTop: '8px', fontWeight: 'bold' }}>Primary Substation <br /><span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>(Central Hub)</span></p>
                  </div>

                  <div style={{ position: 'absolute', top: '75%', left: '85%', transform: 'translate(-50%, -50%)', textAlign: 'center', cursor: 'pointer', padding: '10px', borderRadius: '10px' }}>
                    <div style={{ width: '20px', height: '20px', background: getStatusColor(liveData.substations['Rural Load Center']?.state), borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 15px ${getStatusColor(liveData.substations['Rural Load Center']?.state)}` }}></div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '8px' }}>Rural Load Center</p>
                  </div>
                  {/* Dynamic Connecting Lines (SVG layered beneath nodes) */}
                  <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}>
                    <line x1="15%" y1="25%" x2="45%" y2="55%" stroke={liveData.substations['Urban Load Center']?.state.includes('Fault') ? 'var(--danger-color)' : 'rgba(255,255,255,0.2)'} strokeWidth="2" strokeDasharray={liveData.substations['Urban Load Center']?.state.includes('Fault') ? '0' : '5,5'} />
                    <line x1="45%" y1="55%" x2="85%" y2="75%" stroke={liveData.substations['Primary Substation']?.state.includes('Fault') || liveData.substations['Rural Load Center']?.state.includes('Fault') ? 'var(--danger-color)' : 'rgba(255,255,255,0.2)'} strokeWidth={liveData.status.includes('Fault') ? '4' : '2'} strokeDasharray={liveData.status.includes('Fault') ? '0' : '5,5'} />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Drill-Down View for a specific Node */}
        {activeTab === 'topology' && focusedNode && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                  <button onClick={() => setFocusedNode(null)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', padding: '8px 15px', borderRadius: '5px', cursor: 'pointer' }}>
                    ← Back to Macro Grid
                  </button>
                  <h3 style={{ fontSize: '22px' }}>Sector Isolation: {focusedNode}</h3>
                </div>
                <Target color={getStatusColor(liveData.substations[focusedNode]?.state)} size={28} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: '20px' }}>

                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '20px', borderRadius: '10px', borderTop: `4px solid ${getStatusColor(liveData.substations[focusedNode]?.state)}` }}>
                  <h4 style={{ marginBottom: '15px', color: 'var(--text-secondary)' }}>Live Diagnostics</h4>
                  <p style={{ fontSize: '24px', fontWeight: 'bold', color: getStatusColor(liveData.substations[focusedNode]?.state), marginBottom: '20px' }}>
                    {liveData.substations[focusedNode]?.state}
                  </p>

                  <div style={{ marginBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Fault Location Index:</span>
                    <strong style={{ marginLeft: '10px', fontSize: '18px' }}>{liveData.substations[focusedNode]?.latest_readings?.location || 'N/A'}</strong>
                  </div>
                  <div style={{ marginBottom: '10px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Voltage Level:</span>
                    <strong style={{ marginLeft: '10px', fontSize: '18px' }}>{liveData.substations[focusedNode]?.latest_readings?.voltage?.toFixed(2) || 'N/A'}v</strong>
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Phase Angle Shift:</span>
                    <strong style={{ marginLeft: '10px', fontSize: '18px' }}>{liveData.substations[focusedNode]?.latest_readings?.angle?.toFixed(1) || 'N/A'}°</strong>
                  </div>

                  <p style={{ background: 'rgba(255,255,255,0.05)', padding: '15px', borderRadius: '8px', lineHeight: '1.5' }}>
                    {liveData.substations[focusedNode]?.latest_readings?.ai_layman_explanation}
                  </p>


                </div>

                <div style={{ height: '400px', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'rgba(0,0,0,0.4)', borderRadius: '15px', position: 'relative' }}>
                  <svg width="100%" height="100%" style={{ opacity: 0.1, position: 'absolute' }}>
                    <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
                    </pattern>
                    <rect width="100%" height="100%" fill="url(#grid-pattern)" />
                  </svg>

                  <div style={{ textAlign: 'center', zIndex: 2 }}>
                    <div className={liveData.substations[focusedNode]?.state !== 'Healthy' ? 'animate-pulse' : ''} style={{ width: '60px', height: '60px', background: getStatusColor(liveData.substations[focusedNode]?.state), borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 40px ${getStatusColor(liveData.substations[focusedNode]?.state)}` }}></div>
                    <p style={{ color: 'white', fontSize: '24px', marginTop: '15px', fontWeight: 'bold' }}>{focusedNode}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '16px', marginTop: '5px' }}>Sector Isolation View</p>
                    {liveData.substations[focusedNode]?.state !== 'Healthy' && (
                      <div style={{ marginTop: '20px', padding: '8px 15px', background: 'var(--danger-color)', color: 'white', borderRadius: '20px', fontWeight: 'bold', display: 'inline-block' }}>
                        Target Acquired: Loc {liveData.substations[focusedNode]?.latest_readings?.location}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}


        {/* New Live Telemetry Stream Module */}
        {activeTab === 'telemetry' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '22px' }}>Real-Time Data Streaming</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '5px' }}>Live oscilloscope feed matching Phase A and Phase B voltages</p>
                </div>
                <Activity color="var(--accent-color)" size={28} />
              </div>

              <div style={{ height: '300px', background: '#0a0a0f', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', position: 'relative', overflow: 'hidden', padding: '15px' }}>

                {/* Mock Sine Waves using SVG */}
                <svg width="100%" height="100%" viewBox="0 0 1000 200" preserveAspectRatio="none">
                  {/* Background Grid */}
                  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                  </pattern>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                  <line x1="0" y1="100" x2="1000" y2="100" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />

                  {/* Sine Wave paths (mocked) */}
                  <path d="M0 100 Q 50 20, 100 100 T 200 100 T 300 100 T 400 100 T 500 100 T 600 100 T 700 100 T 800 100 T 900 100 T 1000 100" fill="none" stroke="var(--success-color)" strokeWidth="2" className="animate-pulse" />
                  <path d="M0 100 Q 50 180, 100 100 T 200 100 T 300 100 T 400 100 T 500 100 T 600 100 T 700 100 T 800 100 T 900 100 T 1000 100" fill="none" stroke="var(--accent-color)" strokeWidth="2" style={{ opacity: 0.6 }} />

                  {gridData.status.includes('Fault') && (
                    <path d="M400 100 L 450 -50 L 500 100" fill="none" stroke="var(--danger-color)" strokeWidth="4" />
                  )}
                </svg>

                <div style={{ position: 'absolute', top: '15px', right: '15px', display: 'flex', gap: '10px' }}>
                  <span style={{ background: 'rgba(0,0,0,0.5)', padding: '5px 10px', borderRadius: '5px', fontSize: '12px', color: 'var(--success-color)' }}>● Live Feed</span>
                  <span style={{ background: 'rgba(0,0,0,0.5)', padding: '5px 10px', borderRadius: '5px', fontSize: '12px', color: 'var(--text-secondary)' }}>50 Hz Frequency</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sequential Dataset Processor Module */}
        {activeTab === 'stream' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '22px' }}>Line-By-Line Dataset Aggregator</h3>
                <Activity color="var(--accent-color)" size={28} />
              </div>

              <p style={{ color: 'var(--text-secondary)', marginBottom: '15px' }}>Consuming <code>pmu</code> sequentially to simulate linear chronological telemetry events...</p>

              <div style={{
                background: 'rgba(0,0,0,0.6)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                height: '400px',
                overflowY: 'auto',
                padding: '15px',
                fontFamily: 'monospace',
                display: 'flex',
                flexDirection: 'column-reverse'
              }}>
                {datasetLog.length === 0 ? (
                  <div style={{ color: 'var(--text-secondary)' }}>Awaiting backend dataset sequence heartbeat...</div>
                ) : (
                  [...datasetLog].reverse().map((log, i) => (
                    <div key={i} style={{
                      marginBottom: '8px',
                      color: log.includes('Healthy') ? 'var(--success-color)' : (log.includes('PROCESSED -> Critical') ? 'var(--danger-color)' : 'var(--warning-color)'),
                      borderBottom: '1px solid rgba(255,255,255,0.02)',
                      paddingBottom: '8px'
                    }}>
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* New Grid Reliability & Response Module */}
        {activeTab === 'reliability' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '22px' }}>Reliability & Response Optimization</h3>
                <BarChart2 color="var(--accent-color)" size={28} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

                {/* Uptime Tracking */}
                <div style={{ padding: '25px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderTop: '4px solid var(--success-color)' }}>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '10px', textTransform: 'uppercase' }}>Grid Reliability (Uptime)</p>
                  <h2 style={{ fontSize: '48px', color: 'var(--text-primary)', margin: '0 0 10px 0' }}>99.98%</h2>
                  <p style={{ fontSize: '14px', color: 'var(--success-color)' }}>▲ +2.4% Since Quantum Deployment</p>

                  <div style={{ marginTop: '20px' }}>
                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px' }}>
                      <div style={{ width: '99.98%', height: '100%', background: 'var(--success-color)', borderRadius: '4px' }}></div>
                    </div>
                  </div>
                </div>

                {/* Recovery Tracking */}
                <div style={{ padding: '25px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderTop: '4px solid var(--accent-color)' }}>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '10px', textTransform: 'uppercase' }}>Mean Time to Detect Anomalies</p>
                  <h2 style={{ fontSize: '48px', color: 'var(--text-primary)', margin: '0 0 10px 0' }}>14<span style={{ fontSize: '24px', color: 'var(--text-secondary)' }}> milliseconds</span></h2>
                  <p style={{ fontSize: '14px', color: 'var(--success-color)' }}>▼ -85% Reduction vs Classic Supervisory Control and Data Acquisition</p>

                  <div style={{ marginTop: '20px' }}>
                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px' }}>
                      <div style={{ width: '15%', height: '100%', background: 'var(--accent-color)', borderRadius: '4px' }}></div>
                    </div>
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* Quantum Circuit Visualizer */}
        {activeTab === 'circuit' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '22px' }}>PennyLane Quantum Representation</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '5px' }}>Live inference parameterization on a simulated Hilbert space</p>
                </div>
                <Cpu color="var(--accent-color)" size={28} />
              </div>

              <div style={{
                minHeight: `${Math.max(350, 140 + circuitConfig.n_qubits * 74)}px`,
                background: '#0a0a0f',
                borderRadius: '10px',
                border: `1px solid ${liveData.status.includes('Fault') ? 'var(--danger-color)' : 'rgba(255,255,255,0.1)'}`,
                position: 'relative',
                overflow: 'hidden',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                boxShadow: liveData.status.includes('Fault') ? 'inset 0 0 50px rgba(255,50,50,0.2)' : 'none',
                transition: 'all 0.3s ease'
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '18px' }}>
                  <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(14,165,233,0.08)', border: '1px solid rgba(14,165,233,0.24)' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#7dd3fc', marginBottom: '8px' }}>Current Row</div>
                    <div style={{ fontSize: '14px', color: 'white', marginBottom: '4px' }}>
                      V: {formatMetric(circuitTrace?.raw_input?.voltage)} pu
                    </div>
                    <div style={{ fontSize: '14px', color: 'white', marginBottom: '4px' }}>
                      Angle: {formatMetric(circuitTrace?.raw_input?.angle)}°
                    </div>
                    <div style={{ fontSize: '14px', color: 'white' }}>
                      Node: {formatMetric(circuitTrace?.raw_input?.location, 0)}
                    </div>
                  </div>

                  <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.24)' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#d8b4fe', marginBottom: '8px' }}>Scaled Tensor</div>
                    <div style={{ fontSize: '14px', color: 'white', lineHeight: '1.6' }}>
                      {circuitTrace?.scaled_input?.map((value) => formatSignedMetric(value))?.join(', ') || '--'}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                      Source: {circuitTrace?.source === 'manual' ? 'Manual test signal' : 'Streaming dataset row'}
                    </div>
                  </div>

                  <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.24)' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#86efac', marginBottom: '8px' }}>Live Prediction</div>
                    <div style={{ fontSize: '16px', color: 'white', fontWeight: 'bold', marginBottom: '4px' }}>
                      {circuitTrace?.predicted_class || 'Awaiting live input'}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      Confidence: {formatMetric(circuitTrace?.confidence)}%
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Auto-synced with backend model: {circuitConfig.n_qubits} qubits
                  </p>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ padding: '8px 12px', borderRadius: '999px', background: 'rgba(14,165,233,0.14)', border: '1px solid rgba(14,165,233,0.35)', fontSize: '12px' }}>
                      AmplitudeEmbedding
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: '999px', background: 'rgba(168,85,247,0.14)', border: '1px solid rgba(168,85,247,0.35)', fontSize: '12px' }}>
                      Linear CNOT chain
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: '999px', background: 'rgba(34,197,94,0.14)', border: '1px solid rgba(34,197,94,0.35)', fontSize: '12px' }}>
                      {circuitConfig.n_qubits} Pauli-Z outputs
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '26px' }}>
                  {circuitWireIndices.map((wireIndex) => {
                    const wireTrace = wireDetails[wireIndex] || {};
                    const ampStrength = clamp(wireTrace.amp_one_probability ?? 0.5, 0, 1);
                    const measurementZ = wireTrace.measurement_z ?? 0;
                    const measurementColor = getMeasurementColor(measurementZ);
                    const rotationMagnitude = clamp(Math.abs((wireTrace.rotation ?? 0) / Math.PI), 0, 1);

                    return (
                    <div
                      key={`wire-${wireIndex}`}
                      style={{ display: 'grid', gridTemplateColumns: '72px 1fr', alignItems: 'center', gap: '18px' }}
                    >
                      <div style={{ fontWeight: 'bold', color: 'white', fontFamily: 'monospace', fontSize: '18px' }}>
                        {`|q${wireIndex}>`}
                      </div>

                      <div
                        style={{
                          position: 'relative',
                          display: 'grid',
                          gridTemplateColumns: `repeat(${circuitTrackColumns}, minmax(44px, 72px))`,
                          columnGap: '16px',
                          alignItems: 'center'
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            left: '12px',
                            right: '12px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            height: '2px',
                            background: `linear-gradient(90deg, rgba(14,165,233,${0.2 + ampStrength * 0.55}) 0%, rgba(255,255,255,0.98) 45%, rgba(255,255,255,${0.45 + Math.abs(measurementZ) * 0.35}) 100%)`
                          }}
                        ></div>

                        <div
                          style={{
                            ...getCircuitGateStyle('embedding'),
                            boxShadow: `0 0 20px rgba(56,189,248,${0.18 + ampStrength * 0.55})`
                          }}
                        >
                          <span>AMP</span>
                          <span style={{ fontSize: '9px', opacity: 0.85 }}>{`${Math.round(ampStrength * 100)}% |1>`}</span>
                        </div>
                        <div style={getCircuitGateStyle('hadamard')}>
                          <span>H</span>
                          <span style={{ fontSize: '9px', opacity: 0.85 }}>mix</span>
                        </div>

                        {entanglementColumns.map((pairIndex) => {
                          const isControl = wireIndex === pairIndex;
                          const isTarget = wireIndex === pairIndex + 1;
                          const pairActivity = clamp(
                            (
                              Math.abs(wireDetails[pairIndex]?.measurement_z ?? 0) +
                              Math.abs(wireDetails[pairIndex + 1]?.measurement_z ?? 0)
                            ) / 2,
                            0,
                            1
                          );

                          return (
                            <div
                              key={`pair-${pairIndex}`}
                              style={{
                                minHeight: '40px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative',
                                zIndex: 1
                              }}
                            >
                              {isControl && (
                                <div
                                  className="animate-pulse"
                                  style={{
                                    width: '14px',
                                    height: '14px',
                                    background: 'white',
                                    borderRadius: '50%',
                                    boxShadow: `0 0 16px rgba(255,255,255,${0.3 + pairActivity * 0.4})`
                                  }}
                                ></div>
                              )}

                              {isTarget && (
                                <div
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    border: '2px solid white',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    position: 'relative',
                                    background: `rgba(255,255,255,${0.04 + pairActivity * 0.14})`
                                  }}
                                >
                                  <div style={{ width: '12px', height: '2px', background: 'white' }}></div>
                                  <div style={{ width: '2px', height: '12px', background: 'white', position: 'absolute' }}></div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        <div
                          style={{
                            ...getCircuitGateStyle('rotation'),
                            boxShadow: `0 0 18px rgba(168,85,247,${0.15 + rotationMagnitude * 0.4})`
                          }}
                        >
                          <span>RY</span>
                          <span style={{ fontSize: '9px', opacity: 0.85 }}>{formatSignedMetric(wireTrace.rotation)}</span>
                        </div>
                        <div
                          style={{
                            ...getCircuitGateStyle('measurement'),
                            border: `1px solid ${measurementColor}`,
                            boxShadow: `0 0 18px ${measurementColor}55`
                          }}
                        >
                          <span>{`Z${wireIndex}`}</span>
                          <span style={{ fontSize: '9px', opacity: 0.9 }}>{formatSignedMetric(measurementZ)}</span>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.25)' }}>
                    <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#7dd3fc', marginBottom: '6px' }}>State Prep</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                      Amplitude encoding expands the current row into a 16-value quantum state over all wires.
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                      {dominantBasisStates.length > 0 ? dominantBasisStates.map((basisState) => (
                        <div
                          key={basisState.state}
                          style={{ padding: '6px 10px', borderRadius: '999px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '12px' }}
                        >
                          {basisState.state} · {(basisState.probability * 100).toFixed(1)}%
                        </div>
                      )) : (
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Waiting for the next row trace...</div>
                      )}
                    </div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.25)' }}>
                    <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#d8b4fe', marginBottom: '6px' }}>Entanglement</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                      {entanglementColumns.length > 0
                        ? `CNOT gates link neighboring wires in sequence: ${entanglementSummary}.`
                        : 'Single-wire circuit: no entanglement links are present.'}
                    </div>
                    <div style={{ marginTop: '12px', fontSize: '12px', color: 'white' }}>
                      Active feed: {circuitTrace?.source === 'manual' ? 'Manual input probe' : 'Sequential dataset stream'}
                    </div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)' }}>
                    <div style={{ fontSize: '12px', textTransform: 'uppercase', color: '#86efac', marginBottom: '6px' }}>Readout</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                      The quantum layer returns {circuitConfig.n_qubits} Pauli-Z expectation values, then the classical head converts them into 3 class probabilities.
                    </div>
                    {classProbabilityEntries.length > 0 ? classProbabilityEntries.map(([label, value]) => {
                      const probabilityColor = getProbabilityColor(label);

                      return (
                        <div key={label} style={{ marginTop: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ color: probabilityColor }}>{label}</span>
                            <span style={{ color: probabilityColor }}>{formatMetric(value)}%</span>
                          </div>
                          <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${clamp(value ?? 0, 0, 100)}%`,
                                height: '100%',
                                background: probabilityColor,
                                boxShadow: label === circuitTrace?.predicted_class ? `0 0 12px ${probabilityColor}` : 'none',
                                borderRadius: '999px'
                              }}
                            ></div>
                          </div>
                        </div>
                      );
                    }) : (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>Awaiting quantum readout...</div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'none' }}>
                {/* Circuit Grid */}
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '40px' }}>
                  <div style={{ width: '40px', fontWeight: 'bold' }}>|q0⟩</div>
                  <div style={{ height: '2px', background: 'white', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-around' }}>
                    <div className="animate-pulse" style={{ width: '40px', height: '40px', background: 'rgba(59,130,246,0.2)', border: '2px solid var(--accent-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>H</div>
                    <div style={{ width: '40px', height: '40px', background: 'rgba(168,85,247,0.2)', border: '2px solid #a855f7', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>Rx</div>
                    <div className="animate-pulse" style={{ width: '15px', height: '15px', background: 'white', borderRadius: '50%' }}></div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '40px' }}>
                  <div style={{ width: '40px', fontWeight: 'bold' }}>|q1⟩</div>
                  <div style={{ height: '2px', background: 'white', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-around', position: 'relative' }}>

                    <div style={{ width: '40px', height: '40px', background: 'rgba(59,130,246,0.2)', border: '2px solid var(--accent-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>H</div>
                    <div className="animate-pulse" style={{ width: '40px', height: '40px', background: 'rgba(168,85,247,0.2)', border: '2px solid #a855f7', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>Ry</div>

                    {/* CNOT Line */}
                    <div style={{ position: 'absolute', right: '16.5%', top: '-40px', height: '40px', width: '2px', background: 'white' }}></div>
                    <div style={{ width: '25px', height: '25px', background: 'transparent', border: '2px solid white', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      <div style={{ width: '100%', height: '2px', background: 'white' }}></div>
                      <div style={{ width: '2px', height: '100%', background: 'white', position: 'absolute' }}></div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div style={{ width: '40px', fontWeight: 'bold' }}>|q2⟩</div>
                  <div style={{ height: '2px', background: 'white', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-around' }}>
                    <div className="animate-pulse" style={{ width: '40px', height: '40px', background: 'rgba(59,130,246,0.2)', border: '2px solid var(--accent-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>H</div>
                    <div style={{ width: '40px', height: '40px', background: 'rgba(168,85,247,0.2)', border: '2px solid #a855f7', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '4px' }}>Rz</div>
                    <div className="animate-pulse" style={{ width: '15px', height: '15px', background: 'white', borderRadius: '50%' }}></div>
                  </div>
                </div>

                {/* Overlay Measurement */}
                <div style={{ position: 'absolute', right: '30px', top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <div style={{ padding: '10px 20px', background: getStatusColor(liveData.status), borderRadius: '8px', fontWeight: 'bold', color: 'white', textAlign: 'center', transition: '0.3s' }}>
                    M: {liveData.status.includes('Fault') ? '<-1>' : '<1>'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'center' }}>Expectation Value</div>
                </div>
                </div>

              </div>
            </div>
          </div>
        )}

      </main>
    </>
  );
};

export default Dashboard;
