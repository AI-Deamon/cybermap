-- Launch topics, subtopics, prerequisites and related subtopics (T042). Idempotent.
-- Topic names are unique across the seed so later seed files can refer to them by name.

insert into topics (name, domain_id, description)
select v.name, d.id, v.descr
from (values
  ('Web Application Security', 'Cross-site Scripting', 'Injecting script into pages other users view (XSS).'),
  ('Web Application Security', 'SQL Injection', 'Manipulating database queries through untrusted input (SQLi).'),
  ('Web Application Security', 'Cross-Site Request Forgery', 'Tricking a signed-in browser into sending unwanted requests (CSRF).'),
  ('Web Application Security', 'Server-Side Request Forgery', 'Making the server fetch attacker-chosen URLs, often internal ones (SSRF).'),
  ('Web Application Security', 'Broken Access Control', 'Reaching data or actions the user should not be allowed to.'),
  ('Network Security', 'Network Fundamentals', 'TCP/IP, routing, DNS and how traffic moves.'),
  ('Network Security', 'Traffic Analysis', 'Capturing and reading packets to understand network behaviour.'),
  ('Network Security', 'Wireless Security', 'Wi-Fi protocols, their weaknesses and how to test them.'),
  ('Cryptography', 'Cryptography Fundamentals', 'Symmetric and asymmetric ciphers, hashing and randomness.'),
  ('Cryptography', 'TLS', 'How TLS protects connections, and how it is misconfigured.'),
  ('Identity & Access Management', 'Authentication', 'Passwords, MFA and proving who a user is.'),
  ('Identity & Access Management', 'OAuth & OpenID Connect', 'Delegated authorization and federated sign-in.'),
  ('Cloud Security', 'Cloud IAM', 'Identity and permissions in AWS, Azure and GCP.'),
  ('Cloud Security', 'Cloud Storage Misconfiguration', 'Public buckets, leaked keys and exposed data.'),
  ('Cloud Security', 'Container Security', 'Securing Docker images, runtimes and Kubernetes clusters.'),
  ('Secure Software Development', 'Threat Modeling', 'Finding design-level risks before code is written.'),
  ('Secure Software Development', 'Secure Code Review', 'Reading code to find vulnerabilities.'),
  ('Secure Software Development', 'Software Supply Chain', 'Dependencies, build pipelines and package attacks.'),
  ('Mobile Security', 'Android App Security', 'Testing and securing Android applications.'),
  ('Mobile Security', 'iOS App Security', 'Testing and securing iOS applications.'),
  ('Malware Analysis & Reverse Engineering', 'Static Analysis', 'Examining malware without running it.'),
  ('Malware Analysis & Reverse Engineering', 'Dynamic Analysis', 'Running malware in a sandbox to observe behaviour.'),
  ('Malware Analysis & Reverse Engineering', 'Reverse Engineering Basics', 'Disassemblers, decompilers and reading assembly.'),
  ('Binary Exploitation', 'Stack Buffer Overflows', 'Overwriting the stack to take control of execution.'),
  ('Binary Exploitation', 'Exploit Mitigations', 'ASLR, NX, stack canaries and how they raise the bar.'),
  ('Binary Exploitation', 'Return-Oriented Programming', 'Chaining existing code fragments to bypass NX.'),
  ('Digital Forensics & Incident Response', 'Incident Response Process', 'Preparation, detection, containment and recovery.'),
  ('Digital Forensics & Incident Response', 'Memory Forensics', 'Finding evidence in RAM captures.'),
  ('Digital Forensics & Incident Response', 'Disk Forensics', 'Recovering evidence from file systems and disk images.'),
  ('Security Operations & Detection Engineering', 'Logging & SIEM', 'Collecting, storing and searching security logs.'),
  ('Security Operations & Detection Engineering', 'Detection Engineering', 'Writing and tuning detection rules.'),
  ('Security Operations & Detection Engineering', 'Threat Hunting', 'Proactively searching for undetected attackers.'),
  ('Threat Intelligence', 'MITRE ATT&CK', 'The knowledge base of adversary tactics and techniques.'),
  ('Threat Intelligence', 'Threat Intelligence Fundamentals', 'Collecting, analysing and sharing threat information.'),
  ('Penetration Testing & Red Teaming', 'Reconnaissance', 'Mapping a target before testing it.'),
  ('Penetration Testing & Red Teaming', 'Privilege Escalation', 'Going from a foothold to administrator or root.'),
  ('Penetration Testing & Red Teaming', 'Active Directory Attacks', 'Attacking Windows domains, Kerberos and AD misconfigurations.'),
  ('IoT, Embedded & Hardware Security', 'Firmware Analysis', 'Extracting and analysing device firmware.'),
  ('IoT, Embedded & Hardware Security', 'Hardware Interfaces', 'UART, JTAG and SPI access to embedded devices.'),
  ('Governance, Risk & Compliance', 'Risk Management', 'Identifying, assessing and treating security risk.'),
  ('Governance, Risk & Compliance', 'Security Frameworks', 'NIST CSF, ISO 27001, CIS Controls and how to use them.'),
  ('Governance, Risk & Compliance', 'Privacy', 'Privacy principles, GDPR basics and data protection.')
) as v(domain, name, descr)
join domains d on d.name = v.domain
on conflict (domain_id, name) do nothing;

insert into subtopics (name, topic_id, description)
select v.name, t.id, v.descr
from (values
  ('Cross-site Scripting', 'Reflected XSS', 'Payload is reflected from the request into the response.'),
  ('Cross-site Scripting', 'Stored XSS', 'Payload is saved by the app and served to other users.'),
  ('Cross-site Scripting', 'DOM-based XSS', 'Client-side JavaScript writes untrusted data into the page.'),
  ('SQL Injection', 'Union-based SQL Injection', 'Using UNION to read data from other tables.'),
  ('SQL Injection', 'Blind SQL Injection', 'Inferring data from true/false or timing differences.'),
  ('SQL Injection', 'Second-order SQL Injection', 'Stored input that is later used unsafely in a query.'),
  ('Broken Access Control', 'Insecure Direct Object Reference', 'Changing an ID to reach another user''s data.'),
  ('Broken Access Control', 'Vertical Privilege Escalation', 'Reaching admin-only functions as a normal user.'),
  ('Server-Side Request Forgery', 'Cloud Metadata SSRF', 'Abusing SSRF to read cloud instance credentials.'),
  ('Network Fundamentals', 'TCP/IP Model', 'Layers, addressing and how packets are routed.'),
  ('Network Fundamentals', 'DNS', 'Name resolution and its attack surface.'),
  ('Traffic Analysis', 'Packet Capture', 'Recording traffic with tools like Wireshark and tcpdump.'),
  ('Wireless Security', 'WPA2 Handshake Attacks', 'Capturing and cracking Wi-Fi handshakes.'),
  ('Cryptography Fundamentals', 'Symmetric Encryption', 'AES, modes of operation and their pitfalls.'),
  ('Cryptography Fundamentals', 'Public-Key Cryptography', 'RSA, elliptic curves and digital signatures.'),
  ('Cryptography Fundamentals', 'Hash Functions', 'Integrity, password hashing and collisions.'),
  ('TLS', 'Certificates & PKI', 'How certificates are issued, validated and revoked.'),
  ('Authentication', 'Password Storage', 'Salting, slow hashes and credential stuffing.'),
  ('Authentication', 'Multi-Factor Authentication', 'Second factors and how they are bypassed.'),
  ('OAuth & OpenID Connect', 'Authorization Code Flow', 'The standard OAuth flow and PKCE.'),
  ('Container Security', 'Kubernetes Security', 'RBAC, network policies and pod security.'),
  ('Stack Buffer Overflows', 'Saved Return Address Overwrite', 'The classic stack smash.'),
  ('Exploit Mitigations', 'ASLR', 'Address space layout randomization.'),
  ('Exploit Mitigations', 'Stack Canaries', 'Detecting stack corruption before return.'),
  ('Memory Forensics', 'Volatility Framework', 'Analysing memory images with Volatility.'),
  ('Privilege Escalation', 'Linux Privilege Escalation', 'SUID binaries, sudo misconfigurations and kernel exploits.'),
  ('Privilege Escalation', 'Windows Privilege Escalation', 'Service misconfigurations, tokens and unquoted paths.'),
  ('Active Directory Attacks', 'Kerberoasting', 'Cracking service account tickets offline.'),
  ('Hardware Interfaces', 'UART', 'Serial consoles on embedded boards.'),
  ('Hardware Interfaces', 'JTAG', 'Debug interfaces for reading and controlling chips.')
) as v(topic, name, descr)
join topics t on t.name = v.topic
on conflict (topic_id, name) do nothing;

insert into topic_prerequisites (topic_id, prerequisite_topic_id)
select t.id, p.id
from (values
  ('OAuth & OpenID Connect', 'Authentication'),
  ('TLS', 'Cryptography Fundamentals'),
  ('Return-Oriented Programming', 'Stack Buffer Overflows'),
  ('Return-Oriented Programming', 'Exploit Mitigations'),
  ('Exploit Mitigations', 'Stack Buffer Overflows'),
  ('Memory Forensics', 'Incident Response Process'),
  ('Disk Forensics', 'Incident Response Process'),
  ('Detection Engineering', 'Logging & SIEM'),
  ('Threat Hunting', 'Logging & SIEM'),
  ('Privilege Escalation', 'Reconnaissance'),
  ('Active Directory Attacks', 'Reconnaissance'),
  ('Traffic Analysis', 'Network Fundamentals'),
  ('Server-Side Request Forgery', 'Network Fundamentals'),
  ('Cloud Storage Misconfiguration', 'Cloud IAM'),
  ('Dynamic Analysis', 'Static Analysis'),
  ('Static Analysis', 'Reverse Engineering Basics')
) as v(topic, prereq)
join topics t on t.name = v.topic
join topics p on p.name = v.prereq
on conflict do nothing;

insert into subtopic_relations (subtopic_a_id, subtopic_b_id)
select least(a.id, b.id), greatest(a.id, b.id)
from (values
  ('Reflected XSS', 'Stored XSS'),
  ('Stored XSS', 'DOM-based XSS'),
  ('Union-based SQL Injection', 'Blind SQL Injection'),
  ('Blind SQL Injection', 'Second-order SQL Injection'),
  ('Insecure Direct Object Reference', 'Vertical Privilege Escalation'),
  ('Saved Return Address Overwrite', 'Stack Canaries'),
  ('Linux Privilege Escalation', 'Windows Privilege Escalation'),
  ('UART', 'JTAG')
) as v(a, b)
join subtopics a on a.name = v.a
join subtopics b on b.name = v.b
on conflict do nothing;
