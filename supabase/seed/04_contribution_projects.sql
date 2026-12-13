-- Candidate contribution projects (T068). Idempotent.
-- Inserted as DRAFT: a maintainer verifies each project before it is published (FR-003, T107).
-- Every repository and contributing-guide URL responded with HTTP 200 on 2026-12-13.

insert into contribution_projects (name, description, repo_url, difficulty, language, contribution_guide_url, status)
select v.name, v.description, v.repo_url, v.difficulty, v.language, v.guide, 'draft'
from (values
  ('OWASP Cheat Sheet Series', 'Concise, practical security guidance for developers, written in Markdown. Great first contributions: fixing outdated advice and improving examples.', 'https://github.com/OWASP/CheatSheetSeries', 'beginner', 'Markdown', 'https://github.com/OWASP/CheatSheetSeries/blob/master/CONTRIBUTING.md'),
  ('OWASP Juice Shop', 'A deliberately insecure web application used for security training. Contributions include new challenges, fixes and translations.', 'https://github.com/juice-shop/juice-shop', 'beginner', 'TypeScript', 'https://github.com/juice-shop/juice-shop/blob/develop/CONTRIBUTING.md'),
  ('Nuclei Templates', 'Community-written YAML templates for the Nuclei vulnerability scanner. Writing a template for a published CVE is a common first contribution.', 'https://github.com/projectdiscovery/nuclei-templates', 'beginner', 'YAML', 'https://github.com/projectdiscovery/nuclei-templates/blob/main/CONTRIBUTING.md'),
  ('Sigma', 'The generic detection rule format and its rule repository. New detection rules and fixes to existing ones are welcome.', 'https://github.com/SigmaHQ/sigma', 'beginner', 'YAML', 'https://github.com/SigmaHQ/sigma/blob/master/CONTRIBUTING.md'),
  ('ZAP (Zed Attack Proxy)', 'A widely used open-source web application security scanner. Good-first-issue labels cover the core and add-ons.', 'https://github.com/zaproxy/zaproxy', 'intermediate', 'Java', 'https://github.com/zaproxy/zaproxy/blob/main/CONTRIBUTING.md'),
  ('Semgrep Rules', 'Static analysis rules for many languages. Contributions add rules for insecure patterns and improve existing ones.', 'https://github.com/semgrep/semgrep-rules', 'intermediate', 'YAML', 'https://github.com/semgrep/semgrep-rules/blob/develop/CONTRIBUTING.md'),
  ('Metasploit Framework', 'The penetration testing framework. Contributions include modules, bug fixes and documentation.', 'https://github.com/rapid7/metasploit-framework', 'advanced', 'Ruby', 'https://github.com/rapid7/metasploit-framework/blob/master/CONTRIBUTING.md')
) as v(name, description, repo_url, difficulty, language, guide)
on conflict (repo_url) do nothing;
