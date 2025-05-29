import React, { useEffect, useRef, useState } from 'react';
import './App.css';
import { Excalidraw } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/types/element/types';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types/types';

function App() {
  const [elements, setElements] = useState<ExcalidrawElement[]>([]);
  const [appState, setAppState] = useState({
    viewBackgroundColor: "#ffffff",
  });
  const [lastUpdateTimestamp, setLastUpdateTimestamp] = useState(0);
  const excalidrawAPIRef = useRef<ExcalidrawImperativeAPI | null>(null);

  useEffect(() => {
    // Expose API for programmatic access
    (window as any).loadExcalidrawElements = (elementsData: any, appStateData?: any) => {
      if (elementsData) {
        setElements(elementsData);
      }
      if (appStateData) {
        setAppState(prevState => ({ ...prevState, ...appStateData }));
      }
    };

    // Expose API to get current elements
    (window as any).getCurrentElements = () => {
      return excalidrawAPIRef.current?.getSceneElements() || [];
    };

    // Simple polling for updates from the API
    const pollForUpdates = async () => {
      try {
        const response = await fetch('/api/current-diagram');
        if (response.ok) {
          const data = await response.json();
          if (data.elements && data.timestamp && data.timestamp > lastUpdateTimestamp) {
            setElements(data.elements);
            if (data.appState) {
              setAppState(prevState => ({ ...prevState, ...data.appState }));
            }
            setLastUpdateTimestamp(data.timestamp);
          }
        }
      } catch (error) {
        // Silently fail if API endpoint not available
      }
    };

    // Poll every 2 seconds for updates
    const pollInterval = setInterval(pollForUpdates, 2000);
    
    // Also check immediately on mount
    pollForUpdates();

    // Cleanup function
    return () => {
      clearInterval(pollInterval);
      // Clean up global functions when component unmounts
      delete (window as any).loadExcalidrawElements;
      delete (window as any).getCurrentElements;
    };
  }, [lastUpdateTimestamp]);

  // Update Excalidraw when elements change
  useEffect(() => {
    if (excalidrawAPIRef.current && elements.length > 0) {
      excalidrawAPIRef.current.updateScene({
        elements: elements,
        appState: appState
      });
      // Scroll to content after updating
      setTimeout(() => {
        if (excalidrawAPIRef.current) {
          excalidrawAPIRef.current.scrollToContent();
        }
      }, 100);
    }
  }, [elements, appState]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Excalidraw
        excalidrawAPI={(api) => {
          excalidrawAPIRef.current = api;
        }}
        initialData={{
          elements: elements,
          appState: appState,
          scrollToContent: true,
        }}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: true,
            clearCanvas: true,
            export: {
              saveFileToDisk: true
            },
            loadScene: true,
            saveToActiveFile: true,
            toggleTheme: true,
            saveAsImage: true
          },
          welcomeScreen: true
        }}
      />
    </div>
  );
}

export default App; 