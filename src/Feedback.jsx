import { useState } from 'react';
import { api } from './api.js';
import Modal from './Modal.jsx';

export default function Feedback({ onClose }) {
  const [topic, setTopic] = useState('question');
  const [message, setMessage] = useState('');
  const [state, setState] = useState('');
  const [err, setErr] = useState('');
  const send = async (e) => {
    e.preventDefault();
    setState('sending');
    setErr('');
    try {
      await api.sendMessage({ topic, message });
      setState('sent');
    } catch (e2) {
      setErr(e2.message);
      setState('');
    }
  };
  return (
    <Modal title="Help & feedback" onClose={onClose}>
      {state === 'sent' ? (
        <div className="form">
          <p><strong>Thank you!</strong> Your message has been sent. We&rsquo;ll reply to your email as soon as we can.</p>
          <div className="row"><button className="primary" onClick={onClose}>Close</button></div>
        </div>
      ) : (
        <form className="form" onSubmit={send}>
          <p className="muted small">Ask a question, report a problem or suggest something. We reply by email.</p>
          <label htmlFor="fb-topic">About</label>
          <select id="fb-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="question">A question</option>
            <option value="problem">A problem</option>
            <option value="idea">An idea or request</option>
            <option value="account">My account</option>
            <option value="other">Something else</option>
          </select>
          <label htmlFor="fb-msg">Message</label>
          <textarea id="fb-msg" rows={6} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} dir="auto" required />
          {err && <p className="error">{err}</p>}
          <div className="row gap"><button className="primary" disabled={state === 'sending' || message.trim().length < 5}>{state === 'sending' ? 'Sending…' : 'Send'}</button></div>
        </form>
      )}
    </Modal>
  );
}
