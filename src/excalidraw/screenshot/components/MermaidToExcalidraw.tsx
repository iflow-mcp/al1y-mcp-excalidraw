import React, { useEffect, useRef, useState } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/types/element/types';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types/types';
import { parseMermaidToExcalidraw } from "@excalidraw/mermaid-to-excalidraw";
import { convertToExcalidrawElements, exportToBlob }  from "@excalidraw/excalidraw"

export const MermaidToExcalidraw = () => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [excalidrawElements, setExcalidrawElements] = useState<ExcalidrawElement[]>([]);
  const excalidrawAPIRef = useRef<ExcalidrawImperativeAPI | null>(null);

  useEffect(() => {
    (window as any).excalidrawAPIRef = excalidrawAPIRef;
    (window as any).ExcalidrawExports = { exportToBlob };
  }, []);

  const convertMermaidToExcalidraw = async (diagramText: string) => {
    if (!diagramText.trim()) {
      setExcalidrawElements([]);
      throw new Error('Tried to convert empty diagram');
    }

    setIsLoading(true);

    try {
      const { elements } = await parseMermaidToExcalidraw(diagramText, {
        themeVariables: {
          fontSize: "16px",
        },
      });

      const excalidrawElements = convertToExcalidrawElements(elements);
      setExcalidrawElements(excalidrawElements);

      console.log('Mermaid diagram converted to Excalidraw successfully');
      console.log(excalidrawElements);

    } catch (e) {
      console.error('Error converting Mermaid diagram:', e);
      
      // Handle the known "already registered" error from Mermaid
      if (e instanceof Error && e.message.includes('already registered')) {
        console.warn('Mermaid diagram type already registered, this is expected on re-renders');
        // Try to parse again, as the diagram type should now be available
        try {
          const { elements } = await parseMermaidToExcalidraw(diagramText, {
            themeVariables: {
              fontSize: "16px",
            },
          });
          const excalidrawElements = convertToExcalidrawElements(elements);
          setExcalidrawElements(excalidrawElements);
          console.log('Mermaid diagram converted to Excalidraw successfully on retry');
        } catch (retryError) {
          console.error('Error on retry:', retryError);
          throw new Error(`Parse error: ${retryError instanceof Error ? retryError.message : 'Unknown error'}`);
        }
      } else {
        throw new Error(`Parse error: ${e instanceof Error ? e.message : 'Unknown error'}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const exportExcalidraw = async () => {
    if (!excalidrawAPIRef.current) {
      throw new Error('Excalidraw API not available');
    }

    const elements = excalidrawAPIRef.current.getSceneElements();
    const appState = excalidrawAPIRef.current.getAppState();
    const files = excalidrawAPIRef.current.getFiles();

    if (!elements || elements.length === 0) {
      throw new Error('No elements to export');
    }

    const screenshot = await exportToBlob({
      elements,
      appState: {
        ...appState,
        exportBackground: true,
        viewBackgroundColor: "#ffffff",
        exportWithDarkMode: false,
      },
      files,
      mimeType: "image/png",
      quality: 0.92,
      exportPadding: 10,
    });

    return { screenshot, elements };
  };

  // Expose the programmatic export function globally
  useEffect(() => {
    (window as any).exportExcalidraw = exportExcalidraw;
    (window as any).updateMermaidDiagram = async (diagramText: string) => {
      await convertMermaidToExcalidraw(diagramText);
      // Wait for React to update the elements
      return new Promise(resolve => {
        setTimeout(resolve, 1000); // Give time for React to re-render
      });
    };
    (window as any).isLoading = () => isLoading;
    (window as any).hasElements = () => excalidrawElements.length > 0;
  }, [excalidrawElements, isLoading]);

  // Update Excalidraw scene when elements change
  useEffect(() => {
    if (excalidrawAPIRef.current && excalidrawElements.length > 0) {
      excalidrawAPIRef.current.updateScene({
        elements: excalidrawElements,
        appState: {
          viewBackgroundColor: "#ffffff",
        }
      });
      // Scroll to content after updating
      setTimeout(() => {
        if (excalidrawAPIRef.current) {
          excalidrawAPIRef.current.scrollToContent();
        }
      }, 100);
    }
  }, [excalidrawElements]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {excalidrawElements.length > 0 && (
        <Excalidraw
          excalidrawAPI={(api) => {
            excalidrawAPIRef.current = api;
          }}
          initialData={{
            scrollToContent: true,
            elements: excalidrawElements,
            appState: {
              viewBackgroundColor: "#ffffff",
            }
          }}
          UIOptions={{
            canvasActions: {
              changeViewBackgroundColor: false,
              clearCanvas: false,
              export: false,
              loadScene: false,
              saveToActiveFile: false,
              toggleTheme: false,
              saveAsImage: false
            },
            tools: {
              image: false
            },
            welcomeScreen: false
          }}
        />
      )}
    </div>
  );
}; 