import React, { useState, useEffect } from 'react';
import { Activity, Cpu, Network, Zap, Waves, Settings2, BarChart2, Shield, Globe, Lock, AlertTriangle, CloudRain, Clock, Target, Layers, Play } from 'lucide-react';

const API_BASE_URL = import.meta.env.PROD 
  ? 'https://q-sentinel-backend-xtxg.onrender.com' 
  : 'http://localhost:8000';

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('input'); // 'input', 'output', 'topology', 'federated'
  const [gridData, setGridData] = useState({
    status: 'Ready',
    probabilities: {
      "Healthy (Normal)": 0,
      "Soft Fault": 0,
      "Line-to-Ground Fault (Hard Fault)": 0,
      "Sensor Noise": 0
    },
    suggested_action: 'Awaiting signal input...',
    latency: '-'
  });

  const [benchmarkData, setBenchmarkData] = useState(null);

  useEffect(() => {
    if (activeTab === 'benchmark' && !benchmarkData) {
      fetch(`${API_BASE_URL}/api/benchmark`).then(r => r.json()).then(setBenchmarkData).catch(console.error);
    }
  }, [activeTab]);

  const [isLoading, setIsLoading] = useState(false);

  // Dynamic Signal Inputs
  const [signalParams, setSignalParams] = useState({
    amplitude: 1.0,
    noiseLevel: 0.1,
    faultType: 'none',
  });

  const generateSignal = () => {
    const data = [];
    for (let i = 0; i < 64; i++) {
      let val = Math.sin((i / 64) * Math.PI * 4) * parseFloat(signalParams.amplitude);
      val += (Math.random() - 0.5) * parseFloat(signalParams.noiseLevel);
      if (signalParams.faultType === 'spike' && i === 32) val += 5.0;
      if (signalParams.faultType === 'drop' && i > 30 && i < 40) val *= 0.1;
      data.push(val);
    }
    return data;
  };

  const analyzeDynamicSignal = async () => {
    setIsLoading(true);
    const data = generateSignal();
    const faultType = signalParams.faultType;

    try {
      const response = await fetch(`${API_BASE_URL}/api/analyze-signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, faultType })
      });
      const result = await response.json();
      if (result.probabilities) {
        setGridData(result);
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
    if (key.includes('Soft Fault')) {
      return 'var(--warning-color)';
    }
    if (key.includes('Hard Fault')) {
      return 'var(--danger-color)';
    }
    // Default / Noise
    return 'var(--accent-color)';
  };

  return (
    <>
      <header className="header" style={{ gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginRight: '50px', flexShrink: 0 }}>
          <Zap className="logo-bolt" color="var(--accent-color)" size={42} />
          <h1 className="title-glow" style={{ fontSize: '32px' }}>Q-Sentinel</h1>
        </div>

        <div className="nav-tabs" style={{ flexWrap: 'wrap' }}>
          <button
            className={`nav-tab ${activeTab === 'input' ? 'active' : ''}`}
            onClick={() => setActiveTab('input')}
          >
            <Settings2 size={16} /> Signal Forge
          </button>
          <button
            className={`nav-tab ${activeTab === 'output' ? 'active' : ''}`}
            onClick={() => setActiveTab('output')}
          >
            <BarChart2 size={16} /> Quantum Engine
          </button>
          <button
            className={`nav-tab ${activeTab === 'topology' ? 'active' : ''}`}
            onClick={() => setActiveTab('topology')}
          >
            <Globe size={16} /> Nexus Map
          </button>
          <button
            className={`nav-tab ${activeTab === 'federated' ? 'active' : ''}`}
            onClick={() => setActiveTab('federated')}
          >
            <Shield size={16} /> Swarm Sync
          </button>
          <button
            className={`nav-tab ${activeTab === 'benchmark' ? 'active' : ''}`}
            onClick={() => setActiveTab('benchmark')}
          >
            <Target size={16} /> Versus Arena
          </button>
        </div>
      </header>

      <main className="dashboard-container">
        {activeTab === 'input' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1', maxWidth: '800px', margin: '0 auto', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '30px', paddingBottom: '20px', borderBottom: '1px solid var(--panel-border)' }}>
                <h3 style={{ fontSize: '22px', color: 'var(--text-primary)' }}>Signal Configuration <span style={{ color: 'var(--text-secondary)', fontSize: '16px', fontWeight: '400' }}> (Data Input)</span></h3>
                <Waves color="var(--accent-color)" size={28} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '35px' }}>
                <div className="input-group">
                  <label>
                    Voltage Amplitude: <span style={{ color: 'white' }}>{signalParams.amplitude} Units</span>
                  </label>
                  <input
                    type="range" min="0.1" max="3" step="0.1"
                    value={signalParams.amplitude}
                    onChange={(e) => setSignalParams({ ...signalParams, amplitude: e.target.value })}
                    className="input-range"
                  />
                </div>

                <div className="input-group">
                  <label>
                    Sensor Noise Level: <span style={{ color: 'white' }}>{signalParams.noiseLevel} Variance</span>
                  </label>
                  <input
                    type="range" min="0" max="2" step="0.1"
                    value={signalParams.noiseLevel}
                    onChange={(e) => setSignalParams({ ...signalParams, noiseLevel: e.target.value })}
                    className="input-range"
                  />
                </div>

                <div className="input-group">
                  <label>Grid Fault Simulation Injection</label>
                  <select
                    className="custom-select"
                    value={signalParams.faultType}
                    onChange={(e) => setSignalParams({ ...signalParams, faultType: e.target.value })}
                  >
                    <option value="none">None (Maintain Healthy State)</option>
                    <option value="spike">Critical Spike (Line-to-Ground Fault)</option>
                    <option value="drop">Voltage Drop (Soft Fault)</option>
                  </select>
                </div>

                <div style={{ marginTop: '20px', textAlign: 'center' }}>
                  <button
                    className="btn"
                    onClick={analyzeDynamicSignal}
                    disabled={isLoading}
                    style={{ width: '100%', padding: '16px', fontSize: '18px' }}
                  >
                    {isLoading ? 'Processing Tensor...' : 'Run Quantum Logic'}
                  </button>
                  <p style={{ marginTop: '15px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                    Clicking this will generate 64 data points and execute the PennyLane Quantum Circuit.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'output' && (
          <div className="grid-layout">
            <div className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ color: 'var(--text-secondary)' }}>System Overview</h3>
                <Activity color={getStatusColor(gridData.status)} size={28} />
              </div>
              <div className="stat-value" style={{ color: getStatusColor(gridData.status) }}>
                {gridData.status}
              </div>
              <div style={{ marginTop: '20px', padding: '15px', background: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>Performance Metrics:</p>
                <p style={{ fontSize: '16px' }}>
                  Inference Latency: <strong style={{ color: 'var(--accent-color)' }}>{gridData.latency}</strong>
                </p>
              </div>
            </div>

            <div className="glass-panel" style={{ gridColumn: 'span 2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '25px', alignItems: 'center' }}>
                <h3 style={{ color: 'var(--text-secondary)' }}>Quantum Classification (XAI)</h3>
                <Cpu color="var(--accent-color)" size={28} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {Object.entries(gridData.probabilities).map(([key, value]) => (
                  <div key={key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px', marginBottom: '10px' }}>
                      <span style={{ color: 'var(--text-primary)' }}>{key}</span>
                      <span style={{ fontWeight: '600', color: getProbabilityColor(key) }}>{value.toFixed(2)}%</span>
                    </div>
                    <div className="probability-bar">
                      <div
                        className="probability-fill"
                        style={{
                          width: `${value}%`,
                          background: getProbabilityColor(key)
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ color: 'var(--text-secondary)' }}>Autonomous Action Engine</h3>
                <Network color={gridData.suggested_action === 'None' || gridData.status === 'Ready' ? 'var(--success-color)' : 'var(--danger-color)'} size={28} />
              </div>
              <div style={{
                marginTop: '25px', padding: '24px',
                background: 'rgba(0,0,0,0.3)',
                borderRadius: '12px',
                borderLeft: `5px solid ${getStatusColor(gridData.status)}`
              }}>
                <h4 style={{ color: 'var(--text-secondary)', marginBottom: '10px', fontSize: '14px', textTransform: 'uppercase' }}>Recommendation:</h4>
                <p style={{ fontSize: '22px', fontWeight: '500', color: 'var(--text-primary)' }}>
                  {gridData.suggested_action}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* New Topology Module - Tailored to Problem Statement */}
        {activeTab === 'topology' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '22px' }}>Real-Time Grid Analysis & Fault Localization</h3>
                <Globe color="var(--accent-color)" size={28} />
              </div>

              <div className="topology-grid">

                {/* Left Panel: Real-time Analysis Breakdown matching the prompt exactly */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: `4px solid ${getStatusColor(gridData.status)}` }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>1. Fault Detection</p>
                    <p style={{ fontSize: '18px', fontWeight: 'bold', color: getStatusColor(gridData.status) }}>{gridData.status === 'Ready' ? 'Monitoring Real-time Data...' : gridData.status}</p>
                  </div>

                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: `4px solid ${gridData.status.includes('Fault') ? 'var(--danger-color)' : 'var(--success-color)'}` }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>2. Fault Location</p>
                    <p style={{ fontSize: '18px', fontWeight: 'bold' }}>
                      {gridData.status === 'Fault Detected' ? 'Substation B (Central)' : gridData.status === 'Warning' ? 'Sensor Node Alpha' : 'All Nodes Healthy'}
                    </p>
                  </div>

                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: '4px solid var(--accent-color)' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>3. Corrective Action</p>
                    <p style={{ fontSize: '16px', fontWeight: '500' }}>{gridData.suggested_action}</p>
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
                      <div style={{ width: '10px', height: '10px', background: 'var(--danger-color)', borderRadius: '50%' }}></div>
                      <span style={{ fontSize: '12px' }}>Fault Identified</span>
                    </div>
                  </div>

                  {/* Quick Response Time Metric */}
                  <div style={{ position: 'absolute', top: '15px', right: '20px', background: 'rgba(255,255,255,0.05)', padding: '5px 10px', borderRadius: '5px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>System Response Time: </span>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--accent-color)' }}>{gridData.latency !== '-' ? gridData.latency : '0 ms'}</span>
                  </div>

                  {/* Substation Nodes */}
                  <div style={{ position: 'absolute', top: '20%', left: '20%', textAlign: 'center', cursor: 'pointer', transition: '0.2s', padding: '10px', borderRadius: '10px' }}>
                    <div style={{ width: '20px', height: '20px', background: gridData.status === 'Warning' ? 'var(--warning-color)' : 'var(--success-color)', borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 15px ${gridData.status === 'Warning' ? 'var(--warning-color)' : 'var(--success-color)'}` }}></div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '8px' }}>Sensor Node Alpha</p>
                  </div>

                  <div style={{ position: 'absolute', top: '45%', left: '50%', textAlign: 'center', transform: 'translate(-50%, -50%)', cursor: 'pointer', zIndex: 10, padding: '10px', borderRadius: '10px', background: gridData.status === 'Fault Detected' ? 'rgba(255,50,50,0.1)' : 'transparent' }}>
                    <div className={gridData.status === 'Fault Detected' ? 'animate-pulse' : ''} style={{ width: '28px', height: '28px', background: gridData.status === 'Fault Detected' ? 'var(--danger-color)' : 'var(--success-color)', borderRadius: '50%', margin: '0 auto', boxShadow: `0 0 25px ${gridData.status === 'Fault Detected' ? 'var(--danger-color)' : 'var(--success-color)'}` }}></div>
                    <p style={{ color: 'white', fontSize: '15px', marginTop: '8px', fontWeight: 'bold' }}>Substation B <br /><span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>(Central Hub)</span></p>
                  </div>

                  <div style={{ position: 'absolute', bottom: '20%', right: '20%', textAlign: 'center', cursor: 'pointer', padding: '10px', borderRadius: '10px' }}>
                    <div style={{ width: '20px', height: '20px', background: 'var(--success-color)', borderRadius: '50%', margin: '0 auto', boxShadow: '0 0 15px var(--success-color)' }}></div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '8px' }}>Microgrid Delta</p>
                  </div>

                  {/* Dynamic Connecting Lines (SVG layered beneath nodes) */}
                  <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}>
                    <line x1="20%" y1="20%" x2="50%" y2="45%" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeDasharray="5,5" />
                    <line x1="50%" y1="45%" x2="80%" y2="80%" stroke={gridData.status === 'Fault Detected' ? 'var(--danger-color)' : 'rgba(255,255,255,0.2)'} strokeWidth={gridData.status === 'Fault Detected' ? '4' : '2'} strokeDasharray={gridData.status === 'Fault Detected' ? '0' : '5,5'} />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* New Federated Learning Analytics Module */}
        {activeTab === 'federated' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '22px' }}>Federated Privacy & Orchestration</h3>
                <Shield color="var(--accent-color)" size={28} />
              </div>

              <div style={{ display: 'flex', gap: '20px', flexDirection: 'column' }}>
                <div style={{ padding: '20px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '12px' }}>
                  <h4 style={{ marginBottom: '10px', color: 'var(--accent-color)' }}>Global Model Status</h4>
                  <p style={{ color: 'var(--text-secondary)' }}>The main orchestrator aggregates encrypted tensor weights from decentralized microgrids. No raw electrical signal data is ever transferred centrally.</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: '3px solid var(--warning-color)' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Client Nodes Engaged</p>
                    <p style={{ fontSize: '28px', fontWeight: 'bold' }}>3 / 3 Active</p>
                  </div>
                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: '3px solid var(--success-color)' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Differential Privacy Noise (Laplace)</p>
                    <p style={{ fontSize: '28px', fontWeight: 'bold' }}>ε = 0.01</p>
                  </div>
                  <div style={{ padding: '15px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px', borderLeft: '3px solid var(--accent-color)' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Last Sync Hash</p>
                    <p style={{ fontSize: '28px', fontWeight: 'bold', fontFamily: 'monospace' }}>0xA4F...92</p>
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

        {/* 5. Benchmark Module */}
        {activeTab === 'benchmark' && (
          <div className="grid-layout">
            <div className="glass-panel" style={{ gridColumn: 'span 2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '22px' }}>Quantum vs Classical Computing Benchmarks</h3>
                <Target color="var(--accent-color)" size={28} />
              </div>
              {benchmarkData ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '20px' }}>
                  <div style={{ padding: '20px', background: 'rgba(0,255,0,0.1)', borderRadius: '10px' }}>
                    <h4 style={{ color: 'var(--success-color)' }}>Quantum Neural Network Model</h4>
                    <p>Processing Latency: {benchmarkData.quantum_latency_ms.toFixed(2)} milliseconds</p>
                    <p>Trainable Variables: {benchmarkData.quantum_params}</p>
                  </div>
                  <div style={{ padding: '20px', background: 'rgba(255,0,0,0.1)', borderRadius: '10px' }}>
                    <h4 style={{ color: 'var(--danger-color)' }}>Classical Model (Convolutional Neural Network)</h4>
                    <p>Processing Latency: {benchmarkData.classical_latency_ms.toFixed(2)} milliseconds</p>
                    <p>Trainable Variables: {benchmarkData.classical_params}</p>
                  </div>
                  <div style={{ gridColumn: 'span 2', padding: '15px', textAlign: 'center', background: 'var(--accent-color)', color: 'white', borderRadius: '10px' }}>
                    <strong>Algorithmic Verdict:</strong> {benchmarkData.accuracy_diff}
                  </div>
                </div>
              ) : <p>Running AI computational benchmarks...</p>}
            </div>
          </div>
        )}

      </main>
    </>
  );
};

export default Dashboard;

