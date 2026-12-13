-- The 15 launch domains (research.md → "Proposed 15 Domains"). Idempotent.
insert into domains (name, description, sort_order) values
  ('Web Application Security', 'How web apps break: injection, XSS, access control, sessions and the browser security model.', 1),
  ('Network Security', 'Protocols, traffic analysis, firewalls, segmentation and attacks on the network layer.', 2),
  ('Cryptography', 'Ciphers, hashing, key exchange, TLS and the ways cryptography is misused.', 3),
  ('Identity & Access Management', 'Authentication, authorization, SSO, OAuth/OIDC and privilege management.', 4),
  ('Cloud Security', 'Securing cloud accounts, workloads, storage, IAM and infrastructure as code.', 5),
  ('Secure Software Development', 'Threat modeling, secure coding, code review, SAST/DAST and supply-chain security.', 6),
  ('Mobile Security', 'Android and iOS app security, mobile platform internals and app testing.', 7),
  ('Malware Analysis & Reverse Engineering', 'Static and dynamic analysis, disassembly and understanding malicious code.', 8),
  ('Binary Exploitation', 'Memory corruption, exploit mitigations and low-level exploitation techniques.', 9),
  ('Digital Forensics & Incident Response', 'Evidence collection, disk and memory forensics, and handling incidents.', 10),
  ('Security Operations & Detection Engineering', 'Logging, SIEM, detection rules, threat hunting and the SOC.', 11),
  ('Threat Intelligence', 'Adversary tracking, indicators, frameworks like MITRE ATT&CK and intel analysis.', 12),
  ('Penetration Testing & Red Teaming', 'Methodology, reconnaissance, exploitation, post-exploitation and reporting.', 13),
  ('IoT, Embedded & Hardware Security', 'Firmware, embedded devices, radio protocols and hardware attacks.', 14),
  ('Governance, Risk & Compliance', 'Security frameworks, risk management, policy, privacy and compliance.', 15)
on conflict (name) do update set description = excluded.description, sort_order = excluded.sort_order;
