function ToastMessage({ message }) {
  if (!message) return null;
  return <div className="toast-message" role="status">{message}</div>;
}

export default ToastMessage;
