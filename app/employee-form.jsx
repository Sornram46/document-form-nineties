'use client';

import { useEffect, useRef, useState } from 'react';
import { employeeFields, validateEmployee, validateField } from '../lib/employee.mjs';

const branchSection = {
  id: 'branch-info',
  title: 'สาขาและพื้นที่',
  fields: ['area', 'areaContact', 'areaPhone', 'branch', 'storefrontAddress'],
};

const sections = [
  { id: 'employee', title: 'ข้อมูลพนักงาน', fields: ['fullName', 'nickname', 'phone'] },
  branchSection,
];

const fieldLayout = {
  fullName: 'field--name',
  storefrontAddress: 'field--address',
};
const autocomplete = {
  fullName: 'section-employee name',
  nickname: 'section-employee nickname',
  phone: 'section-employee tel',
  areaPhone: 'section-area tel',
};

const storageLabels = {
  supabase: 'ฐานข้อมูล',
  sqlite: 'SQLite ในเครื่อง',
  'sqlite-test': 'SQLite ฐานทดสอบ',
};

export default function EmployeeForm({ storage }) {
  const submissionId = useRef(null);
  const inFlight = useRef(false);
  const layoutRef = useRef(null);
  const toastSequence = useRef(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [validationToast, setValidationToast] = useState(null);
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [branchExpanded, setBranchExpanded] = useState(false);

  useEffect(() => {
    const layout = layoutRef.current;
    if (!layout || !('IntersectionObserver' in window)
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const belowFold = Array.from(layout.querySelectorAll('[data-scroll-reveal]'))
      .filter((panel) => panel.getBoundingClientRect().top >= window.innerHeight);

    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || target.dataset.scrollReveal !== 'pending') continue;
        target.dataset.scrollReveal = 'visible';
        observer.unobserve(target);
      }
    }, { rootMargin: '0px 0px -12px' });

    for (const panel of belowFold) {
      panel.dataset.scrollReveal = 'pending';
      observer.observe(panel);
    }

    function showFocusedPanel(event) {
      const panel = event.target.closest('[data-scroll-reveal]');
      if (!panel) return;
      panel.dataset.scrollReveal = 'instant';
      observer.unobserve(panel);
    }

    layout.addEventListener('focusin', showFocusedPanel);
    return () => {
      observer.disconnect();
      layout.removeEventListener('focusin', showFocusedPanel);
      for (const panel of belowFold) {
        if (panel.dataset.scrollReveal === 'pending') panel.dataset.scrollReveal = '';
      }
    };
  }, [receipt]);

  useEffect(() => {
    if (focusTarget) document.getElementById(focusTarget.id)?.focus();
  }, [focusTarget]);

  useEffect(() => {
    if (validationToast === null) return;

    const timeout = window.setTimeout(() => {
      setValidationToast((current) => current === validationToast ? null : current);
    }, 4500);

    return () => window.clearTimeout(timeout);
  }, [validationToast]);

  function updateFieldError({ name, value }) {
    const { error } = validateField(name, value);
    setErrors((current) => {
      if (current[name] === error) return current;
      if (error) return { ...current, [name]: error };
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function handleChange({ target }) {
    if (Object.hasOwn(errors, target.name)) updateFieldError(target);
    if (message) setMessage('');
  }

  function handleBlur({ target }) {
    if (Object.hasOwn(employeeFields, target.name)) updateFieldError(target);
  }

  function reportErrors(fieldErrors) {
    const firstInvalid = Object.keys(employeeFields).find((name) => Object.hasOwn(fieldErrors, name));
    setErrors(fieldErrors);
    setValidationToast(++toastSequence.current);
    if (branchSection.fields.some((name) => Object.hasOwn(fieldErrors, name))) setBranchExpanded(true);
    if (firstInvalid) setFocusTarget({ id: firstInvalid });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;

    setMessage('');
    const { employee, errors: fieldErrors } = validateEmployee(Object.fromEntries(new FormData(event.currentTarget)));
    if (Object.keys(fieldErrors).length) {
      reportErrors(fieldErrors);
      return;
    }

    setErrors({});
    setValidationToast(null);
    inFlight.current = true;
    setSaving(true);
    try {
      submissionId.current ??= crypto.randomUUID();
      const response = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: submissionId.current, ...employee }),
        signal: AbortSignal.timeout(12_000),
      });
      const result = await response.json();

      if (response.status === 422 && result.errors) {
        reportErrors(result.errors);
      } else if (!response.ok) {
        setMessage(result.message || 'บันทึกข้อมูลไม่ได้ กรุณาลองอีกครั้ง');
      } else {
        if (!Number.isSafeInteger(result.id)) throw new Error('Invalid record number');
        setReceipt({ id: result.id, storage: result.storage });
        setFocusTarget({ id: 'receipt-heading' });
      }
    } catch {
      setMessage('ยังยืนยันการบันทึกไม่ได้ กรุณาตรวจสอบการเชื่อมต่อแล้วกดบันทึกอีกครั้ง');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function startNewEntry() {
    submissionId.current = null;
    setBranchExpanded(false);
    setReceipt(null);
    setFocusTarget({ id: 'fullName' });
  }

  if (receipt !== null) {
    return (
      <section className="panel receipt" aria-labelledby="receipt-heading">
        <span className="check-mark" aria-hidden="true" />
        <h2 id="receipt-heading" tabIndex={-1}>บันทึกข้อมูลเรียบร้อยแล้ว</h2>
        <p>ลำดับรายการ <strong>{receipt.id}</strong><br />บันทึกลง <strong>{storageLabels[receipt.storage]}</strong></p>
        <button className="primary-button" type="button" onClick={startNewEntry}>กรอกแบบฟอร์มใหม่</button>
      </section>
    );
  }

  return (
    <div className="form-layout" ref={layoutRef}>
      <nav className="section-nav" aria-label="หัวข้อในแบบฟอร์ม" data-scroll-reveal="">
        <p>หัวข้อในแบบฟอร์ม</p>
        <ul>
          {sections.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`} onClick={id === branchSection.id ? () => setBranchExpanded(true) : undefined}>
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <form className="employee-form" method="post" action="/api/employees" noValidate
        onSubmit={handleSubmit} onChange={handleChange} onBlur={handleBlur}>
        {sections.map(({ id, title, fields }) => {
          const collapsible = id === branchSection.id;
          const expanded = !collapsible || branchExpanded;
          const fieldsId = `${id}-fields`;

          return (
            <fieldset key={id} className="panel form-section" disabled={saving} data-scroll-reveal="">
              <legend className="visually-hidden">{title}</legend>
              <h2 id={id} tabIndex={-1}>
                {collapsible ? (
                  <button type="button" className="section-toggle" aria-expanded={expanded}
                    aria-controls={fieldsId} onClick={() => setBranchExpanded((current) => !current)}>
                    {title}
                    <span className="section-toggle-action" aria-hidden="true">{expanded ? 'ย่อ' : 'ขยาย'}</span>
                  </button>
                ) : title}
              </h2>
              <div className="field-grid" id={fieldsId} hidden={!expanded}>
                {fields.map((name) => <EmployeeField key={name} name={name} error={errors[name]} />)}
              </div>
            </fieldset>
          );
        })}

        <div className="form-actions" data-scroll-reveal="">
          {message && <p className="form-message" role="alert">{message}</p>}
          <div className="form-action-notes">
            <p className="required-note">กรุณากรอกข้อมูลให้ครบทุกช่อง</p>
            <p className="required-note">บันทึกไปยัง <strong>{storageLabels[storage]}</strong></p>
          </div>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? 'กำลังบันทึก…' : 'บันทึกข้อมูล'}
            <span className={saving ? 'saving-indicator' : 'arrow'} aria-hidden="true" />
          </button>
        </div>
      </form>

      <div className="toast-region" role="status" aria-atomic="true">
        {validationToast !== null && (
          <p key={validationToast} className="validation-toast">กรุณาแก้ไขข้อมูลในช่องที่แจ้งเตือน</p>
        )}
      </div>
    </div>
  );
}

function EmployeeField({ name, error }) {
  const { label, max, required, multiline, phone } = employeeFields[name];
  const props = {
    id: name,
    name,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${name}-error` : undefined,
  };

  let control;
  if (multiline) {
    control = <textarea {...props} rows={2} maxLength={max} />;
  } else {
    control = <input {...props} type={phone ? 'tel' : 'text'} maxLength={max}
      placeholder={phone ? '08X XXX XXXX' : undefined} autoComplete={autocomplete[name]} />;
  }

  return (
    <div className={fieldLayout[name] ? `field ${fieldLayout[name]}` : 'field'}>
      <label htmlFor={name}>{label}{required && <span className="required" aria-hidden="true"> *</span>}</label>
      {control}
      {error && <p id={`${name}-error`} className="field-error">{error}</p>}
    </div>
  );
}
