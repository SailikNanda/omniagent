/**
 * Skills & Rules Loader for OmniAgent
 * Discovers and exposes skills from workspace /skills directory.
 */
const fs = require('fs');
const path = require('path');

function loadSkills(workspaceRoot) {
  const skillsDir = path.join(workspaceRoot, 'skills');
  const skills = [];

  if (!fs.existsSync(skillsDir)) return skills;

  try {
    const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const skillMd = path.join(skillsDir, entry.name, 'SKILL.md');
        if (fs.existsSync(skillMd)) {
          const content = fs.readFileSync(skillMd, 'utf8');
          // Simple frontmatter parsing
          let name = entry.name;
          let description = '';
          const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
          if (match) {
            const fm = match[1];
            const nameMatch = fm.match(/name:\s*(.+)/);
            const descMatch = fm.match(/description:\s*(.+)/);
            if (nameMatch) name = nameMatch[1].trim();
            if (descMatch) description = descMatch[1].trim();
          }

          skills.push({
            id: entry.name,
            name,
            description,
            path: `skills/${entry.name}/SKILL.md`,
            instructions: content
          });
        }
      }
    }
  } catch (e) {
    console.error('Error loading skills:', e.message);
  }

  return skills;
}

module.exports = {
  loadSkills
};
