import React, { useState, useCallback } from 'react';
import './App.css';

const StepIndicator = ({ steps, currentStep }) => (
  <div className="steps-container">
    {steps.map((step, index) => (
      <div
        key={index}
        className={`step ${index < currentStep ? 'step--done' : ''} ${index === currentStep ? 'step--active' : ''}`}
      >
        <div className="step__icon">
          {index < currentStep ? '✓' : step.icon}
        </div>
        <span className="step__label">{step.label}</span>
        {index < steps.length - 1 && <div className="step__line" />}
      </div>
    ))}
  </div>
);

const Loader = ({ currentStep }) => {
  const steps = [
    { icon: '🧠', label: 'Gerando site com IA...' },
    { icon: '📦', label: 'Criando repositório GitHub...' },
    { icon: '🚀', label: 'Publicando no Vercel...' },
    { icon: '✅', label: 'Finalizando...' },
  ];
  const s = steps[Math.min(currentStep, steps.length - 1)];
  return (
    <div className="loader">
      <div className="loader__orb">
        <div className="loader__ring loader__ring--1" />
        <div className="loader__ring loader__ring--2" />
        <div className="loader__ring loader__ring--3" />
        <span className="loader__icon">{s?.icon}</span>
      </div>
      <p className="loader__text">{s?.label}</p>
      <div className="loader__progress">
        <div className="loader__progress-bar" style={{ width: `${Math.min(((currentStep + 1) / steps.length) * 100, 100)}%` }} />
      </div>
    </div>
  );
};

const ResultCard = ({ result, onReset }) => (
  <div className="result">
    <div className="result__burst">🎉</div>
    <h2 className="result__title">Site publicado com sucesso!</h2>
    <p className="result__subtitle">{result.message}</p>
    <a href={result.siteUrl} target="_blank" rel="noopener noreferrer" className="result__link">
      <span className="result__link-icon">🌐</span>
      <span>{result.siteUrl}</span>
      <span className="result__link-arrow">↗</span>
    </a>
    <div className="result__details">
      <a href={result.repoUrl} target="_blank" rel="noopener noreferrer" className="result__detail-link">
        <span>📁</span> Ver repositório no GitHub
      </a>
    </div>
    <button className="btn btn--secondary" onClick={onReset}>← Criar outro site</button>
  </div>
);

const TagInput = ({ value, onChange }) => {
  const [inputValue, setInputValue] = useState('');
  const addTag = useCallback((tag) => {
    const trimmed = tag.trim();
    if (trimmed && !value.includes(trimmed)) onChange([...value, trimmed]);
    setInputValue('');
  }, [value, onChange]);
  const removeTag = useCallback((index) => {
    onChange(value.filter((_, i) => i !== index));
  }, [value, onChange]);
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(inputValue); }
    else if (e.key === 'Backspace' && !inputValue && value.length > 0) removeTag(value.length - 1);
  };
  return (
    <div className="tag-input">
      <div className="tag-input__tags">
        {value.map((tag, i) => (
          <span key={i} className="tag">{tag}<button type="button" className="tag__remove" onClick={() => removeTag(i)}>×</button></span>
        ))}
        <input
          type="text"
          className="tag-input__field"
          placeholder={value.length === 0 ? 'Ex: Web Design, SEO... (Enter para adicionar)' : 'Adicionar serviço...'}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => inputValue && addTag(inputValue)}
        />
      </div>
    </div>
  );
};

const INITIAL_FORM = { companyName: '', niche: '', city: '', phone: '', services: [] };

export default function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const updateField = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));
  const updateServices = (services) => setForm(prev => ({ ...prev, services }));

  const simulateSteps = async () => {
    setLoadingStep(0);
    await new Promise(r => setTimeout(r, 9000));
    setLoadingStep(1);
    await new Promise(r => setTimeout(r, 8000));
    setLoadingStep(2);
    await new Promise(r => setTimeout(r, 5000));
    setLoadingStep(3);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null); setResult(null);
    if (!form.companyName.trim()) return setError('Informe o nome da empresa.');
    if (!form.niche.trim()) return setError('Informe o nicho/setor.');
    if (!form.city.trim()) return setError('Informe a cidade.');
    if (!form.phone.trim()) return setError('Informe o telefone.');
    if (form.services.length === 0) return setError('Adicione pelo menos um serviço.');
    setIsLoading(true);
    setLoadingStep(0);
    simulateSteps();
    try {
      const response = await fetch('/generate-and-deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: form.companyName.trim(),
          niche: form.niche.trim(),
          city: form.city.trim(),
          phone: form.phone.trim(),
          services: form.services,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Erro desconhecido no servidor.');
      setResult(data);
    } catch (err) {
      setError(err.message || 'Erro ao conectar com o servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => { setForm(INITIAL_FORM); setResult(null); setError(null); setLoadingStep(0); };
  const PIPELINE_STEPS = [
    { icon: '🧠', label: 'IA' }, { icon: '📦', label: 'GitHub' },
    { icon: '🚀', label: 'Vercel' }, { icon: '🌐', label: 'Pronto' },
  ];

  return (
    <div className="app">
      <div className="bg">
        <div className="bg__orb bg__orb--1" />
        <div className="bg__orb bg__orb--2" />
        <div className="bg__orb bg__orb--3" />
        <div className="bg__grid" />
      </div>
      <div className="container">
        <header className="header">
          <div className="header__badge"><span className="header__badge-dot" />Powered by AI</div>
          <h1 className="header__title"><span className="header__title-accent">AI</span> Auto Site Builder</h1>
          <p className="header__subtitle">Preencha os dados da empresa e receba seu site profissional publicado em menos de 2 minutos.</p>
          <div className="header__pills">
            <span className="pill">⚡ OpenAI GPT-4o</span>
            <span className="pill">🐙 GitHub</span>
            <span className="pill">▲ Vercel</span>
          </div>
        </header>
        <main className="card">
          {isLoading ? (
            <Loader currentStep={loadingStep} />
          ) : result ? (
            <ResultCard result={result} onReset={handleReset} />
          ) : (
            <form className="form" onSubmit={handleSubmit} noValidate>
              <div className="form__grid">
                <div className="field field--full">
                  <label className="field__label" htmlFor="companyName"><span className="field__icon">🏢</span>Nome da Empresa</label>
                  <input id="companyName" type="text" className="field__input" placeholder="Ex: Studio Criativo Digital" value={form.companyName} onChange={updateField('companyName')} maxLength={80} />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="niche"><span className="field__icon">🎯</span>Nicho / Setor</label>
                  <input id="niche" type="text" className="field__input" placeholder="Ex: Marketing Digital" value={form.niche} onChange={updateField('niche')} maxLength={60} />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="city"><span className="field__icon">📍</span>Cidade</label>
                  <input id="city" type="text" className="field__input" placeholder="Ex: São Paulo, SP" value={form.city} onChange={updateField('city')} maxLength={60} />
                </div>
                <div className="field field--full">
                  <label className="field__label" htmlFor="phone"><span className="field__icon">📱</span>Telefone / WhatsApp</label>
                  <input id="phone" type="tel" className="field__input" placeholder="Ex: (11) 99999-9999" value={form.phone} onChange={updateField('phone')} maxLength={20} />
                </div>
                <div className="field field--full">
                  <label className="field__label"><span className="field__icon">⚡</span>Serviços Oferecidos</label>
                  <TagInput value={form.services} onChange={updateServices} />
                  <p className="field__hint">Digite e pressione <kbd>Enter</kbd> ou <kbd>,</kbd> para adicionar</p>
                </div>
              </div>
              {error && <div className="error"><span className="error__icon">⚠️</span>{error}</div>}
              <StepIndicator steps={PIPELINE_STEPS} currentStep={-1} />
              <button type="submit" className="btn btn--primary">
                <span className="btn__icon">✨</span>Gerar e Publicar Site<span className="btn__arrow">→</span>
              </button>
              <p className="form__disclaimer">🔒 Seus dados são usados apenas para gerar o site. Tempo estimado: 1–3 minutos.</p>
            </form>
          )}
        </main>
        <footer className="footer"><p>AI Auto Site Builder • Geração automática de sites com IA</p></footer>
      </div>
    </div>
  );
}
