import React from "react";

function Loader({ message = "Calculating Carbon..." }) {
  return (
    <div className="loader-screen" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true"></div>
      <p className="loader-text">{message}</p>
    </div>
  );
}

export default Loader;
