const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function findFiles(dir, files = []) {
    fs.readdirSync(dir).forEach(file => {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            findFiles(fullPath, files);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            files.push(fullPath);
        }
    });
    return files;
}

const allFiles = findFiles(srcDir);

allFiles.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let originalContent = content;

    if (content.includes("useWorkspace")) {

        // Fix pure useEffect
        content = content.replace(/},\s*\[user\]\s*\)/g, "}, [user, activeWorkspace])");
        content = content.replace(/},\s*\[user,\s*loading\]\s*\)/g, "}, [user, loading, activeWorkspace])");
        content = content.replace(/},\s*\[user,\s*loadingData\]\s*\)/g, "}, [user, loadingData, activeWorkspace])");

        if (content !== originalContent) {
            fs.writeFileSync(file, content, 'utf8');
            console.log(`Updated dependencies in ${file}`);
        }
    }
});
