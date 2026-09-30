import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Routes, Route} from "react-router";
import ExampleHtml from './examples/Html.jsx'
import Mui from "./examples/Mui.jsx";

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<ExampleHtml/>}/>
                <Route path="/examples/html" element={<ExampleHtml/>}/>
                <Route path="/examples/mui" element={<Mui/>}/>
            </Routes>
        </BrowserRouter>
    </StrictMode>
)
