import { convertMermaidToExcalidraw } from '../src/excalidraw';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

const IMAGE_EXPORT_DIR = 'images';

async function example() {
    try {
        // Create images directory if it doesn't exist
        await mkdir(IMAGE_EXPORT_DIR, { recursive: true });
        console.log(`📁 Created/verified images directory: ${IMAGE_EXPORT_DIR}`);
        
        // Example 1: Convert a custom Mermaid diagram
        console.log('\n=== Example 1: Convert custom diagram ===');
        const customDiagram = `
graph TD
    A[Start] --> B{Is it working?}
    B -->|Yes| C[Great!]
    B -->|No| D[Fix it]
    D --> A
    C --> E[Done]
`;
        
        const customResult = await convertMermaidToExcalidraw(customDiagram);
        await writeFile(join(IMAGE_EXPORT_DIR, 'custom-diagram.png'), customResult.screenshot);
        console.log('Custom diagram exported as images/custom-diagram.png');
        
        // Example 2: Convert a more complex diagram
        console.log('\n=== Example 2: Convert complex diagram ===');
        const complexDiagram = `
sequenceDiagram
    participant User
    participant App
    participant API
    participant DB
    
    User->>App: Request data
    App->>API: Fetch data
    API->>DB: Query
    DB-->>API: Results
    API-->>App: Data
    App-->>User: Display
`;
        
        const complexResult = await convertMermaidToExcalidraw(complexDiagram);
        await writeFile(join(IMAGE_EXPORT_DIR, 'sequence-diagram.png'), complexResult.screenshot);
        console.log('Sequence diagram exported as images/sequence-diagram.png');
        
        console.log('\n✅ All exports completed successfully!');
        console.log('Files created in images/ folder:');
        console.log('- images/custom-diagram.png (flowchart)');
        console.log('- images/sequence-diagram.png (sequence diagram)');
        
    } catch (error) {
        console.error('Export failed:', error);
    }
}

// Run the example
example(); 