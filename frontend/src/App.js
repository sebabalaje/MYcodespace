import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Game from "@/components/Game";
import Game3D from "@/components/Game3D";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Game />} />
          <Route path="/3d" element={<Game3D />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;