/**
 * MAIN ENTRY POINT
 * 
 * This is where React starts rendering our app.
 * We import App.jsx and render it into the #root element.
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

