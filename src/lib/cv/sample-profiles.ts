import {
  CV_SCHEMA_VERSION,
  type CvDocument,
  type CvSection,
  type CvSectionType,
} from "./schema";
import {
  buildSuggestedSections,
  type OnboardingProfileAnswers,
  type SampleProfileId,
} from "./recommend";

export interface SampleCvProfile {
  id: SampleProfileId;
  label: string;
  shortLabel: string;
  tagline: string;
  document: CvDocument;
}

const ENGINEERING_AI_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "Nadia Rahman",
    headline: "Senior Machine Learning & Platform Engineer",
    email: "nadia.rahman@example.com",
    phone: "+1 (512) 555-0194",
    location: "Austin, TX",
    links: [
      { label: "GitHub", url: "https://github.com/nadiarahman-dev" },
      { label: "LinkedIn", url: "https://linkedin.com/in/nadiarahman-ml" },
      { label: "Portfolio", url: "https://nadiarahman.example.dev" },
    ],
  },
  sections: [
    {
      id: "sample-eng-summary",
      type: "summary",
      title: "Summary",
      entries: [
        {
          id: "eng-sum-1",
          content:
            "Machine learning and distributed systems engineer with 7+ years building low-latency retrieval pipelines, model serving platforms, and resilient TypeScript/Python services supporting 14M+ monthly requests.",
        },
      ],
    },
    {
      id: "sample-eng-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "eng-exp-1",
          company: "Helios Data Systems",
          role: "Senior ML Platform Engineer",
          location: "Austin, TX",
          startDate: "2023-03",
          isCurrent: true,
          bullets: [
            "Architected a hybrid vector + BM25 search engine in Python and Rust, cutting p99 retrieval latency from 290ms to 64ms across 80M indexed documents.",
            "Built automated evaluation harnesses and canary rollout gates for 12 production ranking models, reducing regression incidents by 72%.",
            "Led quarterly GPU inference optimization across 4 platform squads, saving $410K annually while sustaining 99.98% uptime.",
          ],
        },
        {
          id: "eng-exp-2",
          company: "Brightline Analytics",
          role: "Software Engineer II, Backend & Data",
          location: "Chicago, IL",
          startDate: "2020-06",
          endDate: "2023-02",
          bullets: [
            "Designed PostgreSQL and Kafka ingestion pipelines processing 1.4B daily telemetry events with end-to-end schema validation.",
            "Shipped a multi-tenant TypeScript API gateway with fine-grained RBAC and audit logging adopted by 180+ enterprise accounts.",
          ],
        },
        {
          id: "eng-exp-3",
          company: "Verve Cloud Technologies",
          role: "Backend Software Engineer",
          location: "Chicago, IL",
          startDate: "2019-06",
          endDate: "2020-05",
          bullets: [
            "Migrated legacy reporting jobs onto containerized worker queues, slashing nightly batch runtime from 4.5 hours to 38 minutes.",
          ],
        },
      ],
    },
    {
      id: "sample-eng-projects",
      type: "projects",
      title: "Selected Projects",
      entries: [
        {
          id: "eng-proj-1",
          name: "TraceBench — Retrieval Evaluation Suite",
          role: "Creator & Maintainer",
          startDate: "2025-01",
          endDate: "2026-02",
          url: "https://github.com/nadiarahman-dev/tracebench",
          technologies: ["Python", "PostgreSQL", "pgvector", "FastAPI"],
          bullets: [
            "Open-source benchmark comparing dense, sparse, and hybrid retrieval pipelines with reproducible recall@k and p99 histograms (1.8k stars).",
          ],
        },
        {
          id: "eng-proj-2",
          name: "EdgeRoute Inference Proxy",
          role: "Lead Author",
          startDate: "2024-04",
          endDate: "2024-11",
          technologies: ["TypeScript", "Next.js", "Redis", "OpenTelemetry"],
          bullets: [
            "Lightweight model routing proxy providing request batching, circuit breaking, and structured latency traces with sub-4ms overhead.",
          ],
        },
      ],
    },
    {
      id: "sample-eng-skills",
      type: "skills",
      title: "Technical Skills",
      entries: [
        {
          id: "eng-sk-1",
          category: "Languages",
          skills: ["Python", "TypeScript", "SQL", "Rust", "Go"],
        },
        {
          id: "eng-sk-2",
          category: "ML & Retrieval",
          skills: ["PyTorch", "pgvector", "ONNX Runtime", "Ray", "vLLM"],
        },
        {
          id: "eng-sk-3",
          category: "Data & Backend",
          skills: ["PostgreSQL", "Kafka", "Redis", "FastAPI", "Next.js"],
        },
        {
          id: "eng-sk-4",
          category: "Cloud & Infra",
          skills: ["AWS", "Docker", "Kubernetes", "Terraform", "OpenTelemetry"],
        },
      ],
    },
    {
      id: "sample-eng-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "eng-edu-1",
          institution: "University of Illinois Urbana-Champaign",
          degree: "M.S. in Computer Science",
          location: "Champaign, IL",
          startDate: "2017-08",
          endDate: "2019-05",
          gpa: "3.91 / 4.0",
          bullets: [
            "Focus: Distributed Systems, Information Retrieval & Statistical ML.",
          ],
        },
        {
          id: "eng-edu-2",
          institution: "University of Texas at Dallas",
          degree: "B.S. in Computer Engineering",
          location: "Richardson, TX",
          startDate: "2013-08",
          endDate: "2017-05",
          honors: "Magna Cum Laude",
          bullets: [],
        },
      ],
    },
    {
      id: "sample-eng-certs",
      type: "certifications",
      title: "Certifications",
      entries: [
        {
          id: "eng-cert-1",
          name: "AWS Certified Solutions Architect — Professional",
          issuer: "Amazon Web Services",
          issueDate: "2024-06",
        },
        {
          id: "eng-cert-2",
          name: "Certified Kubernetes Administrator (CKA)",
          issuer: "Cloud Native Computing Foundation",
          issueDate: "2023-09",
        },
      ],
    },
    {
      id: "sample-eng-awards",
      type: "awards",
      title: "Honors",
      entries: [
        {
          id: "eng-aw-1",
          title: "Engineering Excellence Award — Search Infra",
          issuer: "Helios Data Systems",
          date: "2025-11",
        },
      ],
    },
    {
      id: "sample-eng-lang",
      type: "languages",
      title: "Languages",
      entries: [
        { id: "eng-l-1", language: "English", proficiency: "native" },
        { id: "eng-l-2", language: "Bengali", proficiency: "native" },
      ],
    },
  ],
};

const ACADEMIC_RESEARCH_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "Dr. Henrik Lindholm",
    headline: "Postdoctoral Research Fellow · Computational Biology & ML",
    email: "h.lindholm@example.edu",
    phone: "+41 44 555 01 82",
    location: "Zurich, Switzerland",
    links: [
      { label: "ORCID", url: "https://orcid.org/0000-0002-1825-0097" },
      { label: "Google Scholar", url: "https://scholar.example.edu/hlindholm" },
      { label: "GitHub", url: "https://github.com/hlindholm-lab" },
    ],
  },
  sections: [
    {
      id: "sample-acad-summary",
      type: "summary",
      title: "Research Profile",
      entries: [
        {
          id: "acad-sum-1",
          content:
            "Computational biologist developing probabilistic graph models for single-cell multi-omics integration and interpretable protein-ligand interaction prediction. Author of 11 peer-reviewed papers with 940+ citations.",
        },
      ],
    },
    {
      id: "sample-acad-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "acad-edu-1",
          institution: "ETH Zurich",
          degree: "Ph.D. in Computational Biology",
          location: "Zurich, Switzerland",
          startDate: "2019-09",
          endDate: "2023-10",
          honors: "ETH Medal for Outstanding Doctoral Thesis",
          bullets: [
            "Dissertation: Equivariant Graph Representations for Multi-Modal Cellular Perturbation Modeling.",
          ],
        },
        {
          id: "acad-edu-2",
          institution: "KTH Royal Institute of Technology",
          degree: "M.Sc. in Machine Learning",
          location: "Stockholm, Sweden",
          startDate: "2017-08",
          endDate: "2019-06",
          gpa: "4.9 / 5.0",
          bullets: [],
        },
        {
          id: "acad-edu-3",
          institution: "Uppsala University",
          degree: "B.Sc. in Engineering Physics",
          location: "Uppsala, Sweden",
          startDate: "2014-08",
          endDate: "2017-06",
          bullets: [],
        },
      ],
    },
    {
      id: "sample-acad-pubs",
      type: "publications",
      title: "Selected Publications",
      entries: [
        {
          id: "acad-pub-1",
          title:
            "Calibrated Graph Diffusion for Cross-Tissue Single-Cell Perturbation Prediction",
          publisher: "Nature Computational Science",
          date: "2025-09",
          authors: ["H. Lindholm", "M. Keller", "S. Alverez"],
          summary:
            "Demonstrates a 24% gain in out-of-distribution perturbation recall across four human atlas benchmarks.",
        },
        {
          id: "acad-pub-2",
          title:
            "Structure-Aware Uncertainty Quantification in Protein Binding Affinity Models",
          publisher: "ICML Workshop on Computational Biology (Spotlight)",
          date: "2024-07",
          authors: ["H. Lindholm", "A. Novak"],
        },
        {
          id: "acad-pub-3",
          title:
            "Scalable Optimal Transport for Longitudinal Spatial Transcriptomics",
          publisher: "Bioinformatics (Oxford Academic)",
          date: "2023-04",
          authors: ["H. Lindholm", "E. Lindqvist", "M. Keller"],
        },
      ],
    },
    {
      id: "sample-acad-exp",
      type: "experience",
      title: "Research & Teaching Experience",
      entries: [
        {
          id: "acad-exp-1",
          company: "Institute of Molecular Systems Biology, ETH Zurich",
          role: "Postdoctoral Research Fellow",
          location: "Zurich, Switzerland",
          startDate: "2023-11",
          isCurrent: true,
          bullets: [
            "Lead computational workstream for an EU Horizon consortium spanning 5 European wet-lab and clinical partners.",
            "Co-advise 3 doctoral candidates and deliver graduate seminars on Probabilistic Deep Learning (85 students).",
          ],
        },
        {
          id: "acad-exp-2",
          company: "Broad Institute (Visiting Scholar)",
          role: "Visiting Graduate Researcher",
          location: "Cambridge, MA",
          startDate: "2022-03",
          endDate: "2022-09",
          bullets: [
            "Built reproducible Snakemake and JAX pipelines benchmarking 9 latent-space alignment methods on 2.2M cells.",
          ],
        },
        {
          id: "acad-exp-3",
          company: "Department of Biosystems, ETH Zurich",
          role: "Graduate Research & Teaching Assistant",
          location: "Zurich, Switzerland",
          startDate: "2019-09",
          endDate: "2023-10",
          bullets: [
            "Developed open-source PyTorch Geometric benchmarks adopted by 30+ academic genomics laboratories.",
          ],
        },
      ],
    },
    {
      id: "sample-acad-awards",
      type: "awards",
      title: "Grants & Honors",
      entries: [
        {
          id: "acad-aw-1",
          title: "SNSF Postdoc.Mobility Fellowship (CHF 135,000)",
          issuer: "Swiss National Science Foundation",
          date: "2024-01",
        },
        {
          id: "acad-aw-2",
          title: "Best Student Paper Finalist",
          issuer: "RECOMB Conference",
          date: "2023-04",
        },
      ],
    },
    {
      id: "sample-acad-skills",
      type: "skills",
      title: "Methods & Tools",
      entries: [
        {
          id: "acad-sk-1",
          category: "Statistical & ML",
          skills: ["PyTorch Geometric", "JAX", "Bayesian Inference", "Optimal Transport"],
        },
        {
          id: "acad-sk-2",
          category: "Bioinformatics",
          skills: ["Scanpy", "AnnData", "Bioconductor", "Single-Cell RNA-seq"],
        },
        {
          id: "acad-sk-3",
          category: "Scientific Computing",
          skills: ["Python", "R", "C++", "Snakemake", "Slurm HPC"],
        },
      ],
    },
    {
      id: "sample-acad-lang",
      type: "languages",
      title: "Languages",
      entries: [
        { id: "acad-l-1", language: "English", proficiency: "fluent" },
        { id: "acad-l-2", language: "Swedish", proficiency: "native" },
        { id: "acad-l-3", language: "German", proficiency: "professional" },
      ],
    },
  ],
};

const PRODUCT_DESIGN_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "Camille Laurent",
    headline: "Principal Product Designer & Design Systems Lead",
    email: "camille.laurent@example.com",
    phone: "+44 20 7946 0821",
    location: "London, UK",
    links: [
      { label: "Portfolio", url: "https://camillelaurent.example.design" },
      { label: "LinkedIn", url: "https://linkedin.com/in/camille-laurent" },
    ],
  },
  sections: [
    {
      id: "sample-pd-summary",
      type: "summary",
      title: "Summary",
      entries: [
        {
          id: "pd-sum-1",
          content:
            "Product designer and systems lead with 8+ years turning complex B2B financial and analytics workflows into calm, accessible web products. Built design systems adopted by 45+ engineers and lifted self-serve activation by 31%.",
        },
      ],
    },
    {
      id: "sample-pd-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "pd-exp-1",
          company: "Monarch Financial Cloud",
          role: "Principal Product Designer",
          location: "London, UK",
          startDate: "2022-05",
          isCurrent: true,
          bullets: [
            "Redesigned treasury onboarding and multi-currency reconciliation flows, raising 14-day team activation from 48% to 63%.",
            "Founded the Atlas Design System (WCAG 2.2 AA) with tokenized Figma libraries synced directly to React/Tailwind primitives.",
            "Partnered with PM and Engineering directors on quarterly discovery and 60+ moderated enterprise usability studies.",
          ],
        },
        {
          id: "pd-exp-2",
          company: "Cinder Analytics Studio",
          role: "Senior Product Designer",
          location: "Paris, France",
          startDate: "2019-02",
          endDate: "2022-04",
          bullets: [
            "Owned end-to-end UX for collaborative SQL notebooks used by 90,000+ weekly active analysts across Europe.",
            "Halved chart configuration time through progressive disclosure and keyboard-first command palettes.",
          ],
        },
        {
          id: "pd-exp-3",
          company: "Atelier Nord Digital",
          role: "Product Designer",
          location: "Paris, France",
          startDate: "2017-09",
          endDate: "2019-01",
          bullets: [
            "Delivered responsive customer portals and interactive prototypes for 8 European fintech and mobility clients.",
          ],
        },
      ],
    },
    {
      id: "sample-pd-projects",
      type: "projects",
      title: "Selected Case Studies",
      entries: [
        {
          id: "pd-proj-1",
          name: "Atlas Tokenized Design System",
          role: "Systems Lead",
          startDate: "2023-06",
          endDate: "2025-11",
          technologies: ["Figma Variables", "React", "Radix UI", "Storybook"],
          bullets: [
            "Unified 3 legacy product suites onto 42 accessible primitives, reducing UI QA regressions by 58% across 6 teams.",
          ],
        },
        {
          id: "pd-proj-2",
          name: "Multi-Currency Treasury Ledger UX",
          role: "Lead Designer",
          startDate: "2022-09",
          endDate: "2023-04",
          technologies: ["Interaction Design", "Usability Testing", "Prototyping"],
          bullets: [
            "Streamlined 7-step batch reconciliation into a single inline audit workspace, saving finance controllers 4 hours weekly.",
          ],
        },
      ],
    },
    {
      id: "sample-pd-skills",
      type: "skills",
      title: "Core Competencies",
      entries: [
        {
          id: "pd-sk-1",
          category: "Design & Craft",
          skills: [
            "Interaction Design",
            "Design Systems",
            "Information Architecture",
            "WCAG 2.2 AA",
          ],
        },
        {
          id: "pd-sk-2",
          category: "Research & Strategy",
          skills: [
            "Usability Testing",
            "Journey Mapping",
            "Experimentation",
            "Product Discovery",
          ],
        },
        {
          id: "pd-sk-3",
          category: "Tools & Code",
          skills: ["Figma", "Framer", "HTML/CSS", "Tailwind CSS", "Storybook"],
        },
      ],
    },
    {
      id: "sample-pd-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "pd-edu-1",
          institution: "University of the Arts London",
          degree: "B.A. (Hons) Interaction Design Arts",
          location: "London, UK",
          startDate: "2014-09",
          endDate: "2017-06",
          honors: "First-Class Honours",
          bullets: [],
        },
      ],
    },
    {
      id: "sample-pd-certs",
      type: "certifications",
      title: "Credentials",
      entries: [
        {
          id: "pd-cert-1",
          name: "IAAP Certified Professional in Accessibility (CPACC)",
          issuer: "IAAP",
          issueDate: "2024-03",
        },
      ],
    },
    {
      id: "sample-pd-awards",
      type: "awards",
      title: "Recognition",
      entries: [
        {
          id: "pd-aw-1",
          title: "UK FinTech UX Excellence Shortlist",
          issuer: "Design Week Awards",
          date: "2024-10",
        },
      ],
    },
    {
      id: "sample-pd-lang",
      type: "languages",
      title: "Languages",
      entries: [
        { id: "pd-l-1", language: "French", proficiency: "native" },
        { id: "pd-l-2", language: "English", proficiency: "fluent" },
        { id: "pd-l-3", language: "Spanish", proficiency: "conversational" },
      ],
    },
  ],
};

const BUSINESS_FINANCE_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "David Okafor",
    headline: "VP of Corporate Strategy & Financial Planning",
    email: "d.okafor@example.com",
    phone: "+1 (416) 555-0148",
    location: "Toronto, ON",
    links: [
      { label: "LinkedIn", url: "https://linkedin.com/in/david-okafor-cfa" },
    ],
  },
  sections: [
    {
      id: "sample-biz-summary",
      type: "summary",
      title: "Executive Summary",
      entries: [
        {
          id: "biz-sum-1",
          content:
            "Finance and strategy executive with 11+ years scaling B2B SaaS and industrial platforms from $65M to $340M ARR. Track record in board reporting, M&A execution, capital allocation, and durable margin expansion.",
        },
      ],
    },
    {
      id: "sample-biz-exp",
      type: "experience",
      title: "Leadership Experience",
      entries: [
        {
          id: "biz-exp-1",
          company: "Meridian Commerce Group",
          role: "Vice President, Strategy & FP&A",
          location: "Toronto, ON",
          startDate: "2022-01",
          isCurrent: true,
          bullets: [
            "Directed annual operating plan, 3-year rolling forecasts, and quarterly board packages across 4 North American units ($340M ARR).",
            "Led financial diligence and post-merger integration for 2 strategic acquisitions totaling $95M EV, achieving 118% of Year-1 synergy targets.",
            "Rebuilt SaaS unit-economics model with Sales and Product leadership, improving net dollar retention from 108% to 119%.",
          ],
        },
        {
          id: "biz-exp-2",
          company: "Alderbrook Consulting Partners",
          role: "Engagement Manager, Corporate Finance",
          location: "New York, NY",
          startDate: "2018-06",
          endDate: "2021-12",
          bullets: [
            "Advised Fortune 500 CFOs on pricing transformation and working-capital programs unlocking $62M in free cash flow.",
            "Managed teams of 5–8 consultants delivering commercial due diligence across 14 private equity transactions.",
          ],
        },
        {
          id: "biz-exp-3",
          company: "Northbridge Capital Markets",
          role: "Senior Financial Analyst, Technology M&A",
          location: "Toronto, ON",
          startDate: "2015-06",
          endDate: "2016-08",
          bullets: [
            "Built DCF, LBO, and merger-consequence models supporting $1.1B in completed North American software advisory mandates.",
          ],
        },
      ],
    },
    {
      id: "sample-biz-vol",
      type: "volunteering",
      title: "Board & Advisory",
      entries: [
        {
          id: "biz-vol-1",
          organization: "Toronto FinTech Founders Collective",
          role: "Finance & Fundraising Advisor",
          location: "Toronto, ON",
          startDate: "2023-01",
          isCurrent: true,
          bullets: [
            "Mentor Series A founders on board governance, cohort retention modeling, and institutional fundraising readiness.",
          ],
        },
      ],
    },
    {
      id: "sample-biz-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "biz-edu-1",
          institution: "Rotman School of Management, Univ. of Toronto",
          degree: "Master of Business Administration (MBA)",
          location: "Toronto, ON",
          startDate: "2016-09",
          endDate: "2018-05",
          honors: "Dean's List",
          bullets: [],
        },
        {
          id: "biz-edu-2",
          institution: "Queen's University",
          degree: "Bachelor of Commerce (Honours)",
          location: "Kingston, ON",
          startDate: "2011-09",
          endDate: "2015-05",
          bullets: [],
        },
      ],
    },
    {
      id: "sample-biz-certs",
      type: "certifications",
      title: "Credentials",
      entries: [
        {
          id: "biz-cert-1",
          name: "Chartered Financial Analyst (CFA)",
          issuer: "CFA Institute",
          issueDate: "2019-08",
        },
        {
          id: "biz-cert-2",
          name: "Financial Modeling & Valuation Analyst",
          issuer: "Corporate Finance Institute",
          issueDate: "2018-11",
        },
      ],
    },
    {
      id: "sample-biz-skills",
      type: "skills",
      title: "Core Capabilities",
      entries: [
        {
          id: "biz-sk-1",
          category: "Finance & Strategy",
          skills: [
            "FP&A",
            "M&A Valuation",
            "Board Reporting",
            "SaaS Unit Economics",
            "Capital Allocation",
          ],
        },
        {
          id: "biz-sk-2",
          category: "Analytics & Systems",
          skills: ["SQL", "Anaplan", "NetSuite", "Power BI", "Excel Modeling"],
        },
        {
          id: "biz-sk-3",
          category: "Leadership",
          skills: ["Cross-Functional Planning", "Investor Relations", "Post-Merger Integration"],
        },
      ],
    },
    {
      id: "sample-biz-awards",
      type: "awards",
      title: "Honors",
      entries: [
        {
          id: "biz-aw-1",
          title: "Top 40 Finance Leaders Under 40",
          issuer: "Canadian SaaS CFO Forum",
          date: "2025-05",
        },
      ],
    },
  ],
};

const STUDENT_GRAD_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "Priya Nair",
    headline: "B.S. Computer Science Graduate · Full-Stack & Systems",
    email: "priya.nair@example.edu",
    phone: "+1 (206) 555-0137",
    location: "Seattle, WA",
    links: [
      { label: "GitHub", url: "https://github.com/priyanair-cs" },
      { label: "LinkedIn", url: "https://linkedin.com/in/priyanair-cs" },
    ],
  },
  sections: [
    {
      id: "sample-stu-summary",
      type: "summary",
      title: "Summary",
      entries: [
        {
          id: "stu-sum-1",
          content:
            "Computer Science graduate focused on full-stack web engineering, distributed systems, and developer tooling. Shipped production TypeScript/Go services during internship and built open-source study tools used by 1,200+ students.",
        },
      ],
    },
    {
      id: "sample-stu-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "stu-edu-1",
          institution: "University of Washington",
          degree: "B.S. in Computer Science",
          location: "Seattle, WA",
          startDate: "2022-09",
          endDate: "2026-06",
          gpa: "3.92 / 4.0",
          honors: "Dean's List (All Quarters)",
          bullets: [
            "Coursework: Distributed Systems, Database Internals, Operating Systems, Machine Learning, Web Security.",
          ],
        },
      ],
    },
    {
      id: "sample-stu-projects",
      type: "projects",
      title: "Projects",
      entries: [
        {
          id: "stu-proj-1",
          name: "CourseGraph — Degree & Prerequisite Planner",
          role: "Lead Developer",
          startDate: "2025-09",
          endDate: "2026-03",
          url: "https://github.com/priyanair-cs/coursegraph",
          technologies: ["TypeScript", "Next.js", "PostgreSQL", "Tailwind CSS"],
          bullets: [
            "Built an interactive DAG schedule planner validating degree prerequisites across 2,400 courses with 1,200+ active student users.",
          ],
        },
        {
          id: "stu-proj-2",
          name: "RaftKV — Replicated Key-Value Store",
          role: "Systems Capstone",
          startDate: "2025-01",
          endDate: "2025-05",
          technologies: ["Go", "gRPC", "Docker"],
          bullets: [
            "Implemented Raft leader election, log compaction, and linearizable reads surviving minority node partitions in automated chaos tests.",
          ],
        },
        {
          id: "stu-proj-3",
          name: "QueryLens — PostgreSQL Plan Visualizer",
          role: "Author",
          startDate: "2024-06",
          endDate: "2024-08",
          technologies: ["React", "TypeScript", "SQL"],
          bullets: [
            "Visualizes EXPLAIN ANALYZE JSON plans to flag sequential scans and index opportunities in under 50ms.",
          ],
        },
      ],
    },
    {
      id: "sample-stu-exp",
      type: "experience",
      title: "Experience",
      entries: [
        {
          id: "stu-exp-1",
          company: "Cascade Cloud Labs",
          role: "Software Engineering Intern",
          location: "Bellevue, WA",
          startDate: "2025-06",
          endDate: "2025-09",
          bullets: [
            "Built a real-time webhook replay dashboard in React and Go, reducing customer support escalations by 34%.",
            "Wrote 48 Playwright and integration tests expanding critical checkout API coverage from 61% to 92%.",
          ],
        },
        {
          id: "stu-exp-2",
          company: "Paul G. Allen School of CSE",
          role: "Undergraduate Teaching Assistant (Data Structures)",
          location: "Seattle, WA",
          startDate: "2024-09",
          endDate: "2025-06",
          bullets: [
            "Led weekly quiz sections for 35 students and authored automated grading test suites in Java.",
          ],
        },
      ],
    },
    {
      id: "sample-stu-skills",
      type: "skills",
      title: "Technical Skills",
      entries: [
        {
          id: "stu-sk-1",
          category: "Languages",
          skills: ["TypeScript", "Python", "Java", "Go", "SQL", "C"],
        },
        {
          id: "stu-sk-2",
          category: "Web & Systems",
          skills: ["React", "Next.js", "Node.js", "PostgreSQL", "gRPC"],
        },
        {
          id: "stu-sk-3",
          category: "DevOps & Testing",
          skills: ["Docker", "Git", "Playwright", "Linux", "GitHub Actions"],
        },
      ],
    },
    {
      id: "sample-stu-certs",
      type: "certifications",
      title: "Certifications",
      entries: [
        {
          id: "stu-cert-1",
          name: "AWS Certified Cloud Practitioner",
          issuer: "Amazon Web Services",
          issueDate: "2025-08",
        },
      ],
    },
    {
      id: "sample-stu-awards",
      type: "awards",
      title: "Honors & Awards",
      entries: [
        {
          id: "stu-aw-1",
          title: "1st Place — DubHacks Developer Tools Track",
          issuer: "University of Washington",
          date: "2025-10",
        },
        {
          id: "stu-aw-2",
          title: "Mary Gates Undergraduate Research Scholarship",
          issuer: "University of Washington",
          date: "2025-02",
        },
      ],
    },
    {
      id: "sample-stu-lang",
      type: "languages",
      title: "Languages",
      entries: [
        { id: "stu-l-1", language: "English", proficiency: "native" },
        { id: "stu-l-2", language: "Hindi", proficiency: "fluent" },
      ],
    },
  ],
};

const BANGLADESH_DOC: CvDocument = {
  schemaVersion: CV_SCHEMA_VERSION,
  basics: {
    fullName: "Ayesha Karim", headline: "Software Engineer · Web Platforms",
    email: "ayesha.karim@example.com", phone: "+880 1712 345678", location: "Dhaka, Bangladesh",
    links: [{ label: "GitHub", url: "https://github.com/ayesha-example" }, { label: "Portfolio", url: "https://ayesha.example.com" }],
  },
  sections: [
    { id: "bd-summary", type: "summary", title: "Professional Profile", entries: [{ id: "bd-summary-1", content: "Software engineer with four years of experience building accessible web applications and reliable APIs. Collaborates with distributed product teams across Bangladesh, Europe and North America, turning complex workflows into useful, maintainable software." }] },
    { id: "bd-experience", type: "experience", title: "Experience", entries: [
      { id: "bd-exp-1", company: "Riverbank Digital", role: "Software Engineer", location: "Dhaka · Remote team", startDate: "2023-02", isCurrent: true, bullets: ["Delivered a TypeScript operations portal used by 120 service teams, reducing manual reporting time by 35%.", "Improved application load time from 3.2s to 1.4s through query optimisation, caching and accessible component design.", "Coordinated releases with designers and engineers in three time zones using written specifications and asynchronous reviews."] },
      { id: "bd-exp-2", company: "Northstar Commerce", role: "Junior Web Developer", location: "Dhaka, Bangladesh", startDate: "2021-08", endDate: "2023-01", bullets: ["Built checkout and order-tracking features serving 18,000 monthly customers with React and PostgreSQL.", "Added regression coverage to payment flows and resolved customer-reported issues with the support team."] },
    ] },
    { id: "bd-projects", type: "projects", title: "Selected Projects", entries: [
      { id: "bd-project-1", name: "OpenDesk — Distributed Team Planner", role: "Creator", url: "https://opendesk.example.com", technologies: ["Next.js", "TypeScript", "PostgreSQL"], bullets: ["Built a time-zone-aware scheduling workspace with keyboard navigation and reusable calendar components.", "Published setup guides and issue templates to support contributions from a distributed community."] },
      { id: "bd-project-2", name: "Community Learning Library", role: "Volunteer developer", technologies: ["React", "Node.js"], bullets: ["Created a searchable catalogue of 600 learning resources with mobile-friendly filtering and bilingual content fields."] },
    ] },
    { id: "bd-skills", type: "skills", title: "Technical Skills", entries: [
      { id: "bd-skill-1", category: "Development", skills: ["TypeScript", "JavaScript", "React", "Next.js", "Node.js"] },
      { id: "bd-skill-2", category: "Data & APIs", skills: ["PostgreSQL", "REST APIs", "Redis", "Schema design"] },
      { id: "bd-skill-3", category: "Delivery", skills: ["Git", "Docker", "CI/CD", "Playwright", "Vitest"] },
      { id: "bd-skill-4", category: "Collaboration", skills: ["Written specifications", "Code review", "Accessible UI", "Async teamwork"] },
    ] },
    { id: "bd-education", type: "education", title: "Education", entries: [
      { id: "bd-edu-1", institution: "University of Dhaka", degree: "B.Sc. in Computer Science & Engineering", startDate: "2017-01", endDate: "2021-06", gpa: "3.72 / 4.00", bullets: ["Capstone: an accessible community services directory with structured search and offline-friendly pages."] },
    ] },
    { id: "bd-certifications", type: "certifications", title: "Professional Development", entries: [
      { id: "bd-cert-1", name: "AWS Certified Cloud Practitioner", issuer: "Amazon Web Services", issueDate: "2025-04" },
      { id: "bd-cert-2", name: "Web Accessibility Foundations", issuer: "W3C / edX", issueDate: "2024-09" },
    ] },
    { id: "bd-awards", type: "awards", title: "Recognition", entries: [
      { id: "bd-award-1", title: "Engineering Quality Award", issuer: "Riverbank Digital", date: "2025", summary: "Recognised for improving release reliability and mentoring two junior engineers." },
    ] },
    { id: "bd-languages", type: "languages", title: "Languages", entries: [
      { id: "bd-lang-1", language: "Bangla", proficiency: "native" },
      { id: "bd-lang-2", language: "English", proficiency: "professional" },
    ] },
  ],
};

export const SAMPLE_PROFILES: readonly SampleCvProfile[] = [
  { id: "bangladesh", label: "Bangladesh Professional", shortLabel: "Bangladesh", tagline: "Dhaka-based engineer with local and distributed-team experience", document: BANGLADESH_DOC },
  {
    id: "engineering-ai",
    label: "Software & AI Engineer",
    shortLabel: "Engineering / AI",
    tagline: "3 engineering roles, ML projects, 4 skill groups, degrees & cloud certs",
    document: ENGINEERING_AI_DOC,
  },
  {
    id: "research-academia",
    label: "Academic & Researcher",
    shortLabel: "Academic CV",
    tagline: "Education-first, peer-reviewed publications, grants & languages",
    document: ACADEMIC_RESEARCH_DOC,
  },
  {
    id: "product-design",
    label: "Product & Design Lead",
    shortLabel: "Product & Design",
    tagline: "Design systems leadership, case studies, accessibility & competencies",
    document: PRODUCT_DESIGN_DOC,
  },
  {
    id: "business-finance",
    label: "Business & Executive",
    shortLabel: "Business / Exec",
    tagline: "Executive summary, P&L impact metrics, MBA, CFA & board advisory",
    document: BUSINESS_FINANCE_DOC,
  },
  {
    id: "student-grad",
    label: "Student & Graduate",
    shortLabel: "Student / Grad",
    tagline: "Education-first, 3 technical projects, internship, honors & cloud cert",
    document: STUDENT_GRAD_DOC,
  },
] as const;

export function getSampleProfile(id: SampleProfileId): SampleCvProfile {
  return (
    SAMPLE_PROFILES.find((p) => p.id === id) ??
    SAMPLE_PROFILES[0]!
  );
}

export function getDefaultSampleProfile(): SampleCvProfile {
  return SAMPLE_PROFILES[0]!;
}

function buildStarterSection(
  type: CvSectionType,
  answers: OnboardingProfileAnswers,
): CvSection {
  const isAcademic =
    answers.resumeTrack === "academic" ||
    answers.field === "research-academia";

  switch (type) {
    case "summary":
      return {
        id: "sec-summary",
        type: "summary",
        title: isAcademic
          ? "Research Profile"
          : answers.resumeTrack === "executive"
            ? "Executive Summary"
            : "Summary",
        entries: [
          {
            id: "sum-1",
            content: isAcademic
              ? "Summarize your research agenda, domain specialization, and notable methodological or publication impact in 2–3 concise sentences."
              : answers.resumeTrack === "student"
                ? "Summarize your degree focus, standout academic or personal projects, and the type of internship or entry-level role you are targeting."
                : "Summarize your core domain expertise, years of experience, and 1–2 headline measurable achievements.",
          },
        ],
      };
    case "experience":
      return {
        id: "sec-experience",
        type: "experience",
        title: isAcademic ? "Research & Academic Experience" : "Experience",
        entries: [
          {
            id: "exp-1",
            company: isAcademic ? "Your University / Lab" : "Your Current Company",
            role: isAcademic ? "Graduate Researcher" : "Your Role Title",
            location:
              answers.country === "us-ca"
                ? "New York, NY"
                : answers.country === "uk-ie"
                  ? "London, UK"
                  : answers.country === "eu-dach"
                    ? "Berlin, Germany"
                    : "Remote",
            startDate: "2024-01",
            isCurrent: true,
            bullets: [
              "Replace with a concrete, quantified outcome from your work (action + scope + measurable result).",
              "Highlight collaboration, systems or initiatives you owned end-to-end.",
            ],
          },
        ],
      };
    case "education":
      return {
        id: "sec-education",
        type: "education",
        title: "Education",
        entries: [
          {
            id: "edu-1",
            institution: "Your University",
            degree: isAcademic
              ? "Ph.D. / M.S. in Your Discipline"
              : "B.S. / M.S. in Your Field",
            startDate: "2020-09",
            endDate: "2024-05",
            bullets: [],
          },
        ],
      };
    case "projects":
      return {
        id: "sec-projects",
        type: "projects",
        title: "Projects",
        entries: [
          {
            id: "proj-1",
            name: "Featured Project Name",
            role: "Creator / Lead",
            startDate: "2025-01",
            technologies: ["Tool 1", "Tool 2", "Tool 3"],
            bullets: [
              "Describe the problem solved, architecture or approach, and measurable impact.",
            ],
          },
        ],
      };
    case "publications":
      return {
        id: "sec-publications",
        type: "publications",
        title: "Publications",
        entries: [
          {
            id: "pub-1",
            title: "Your Paper or Preprint Title",
            publisher: "Conference or Journal Name",
            date: "2025-06",
            authors: ["Your Name", "Co-Author"],
          },
        ],
      };
    case "skills":
      return {
        id: "sec-skills",
        type: "skills",
        title:
          answers.field === "engineering-ai" ? "Technical Skills" : "Skills",
        entries: [
          {
            id: "sk-1",
            category: "Core Skills",
            skills: ["Primary Skill", "Secondary Skill", "Domain Tool"],
          },
          ...(answers.highlights?.includes("multiple-skills")
            ? [
                {
                  id: "sk-2",
                  category: "Tools & Platforms",
                  skills: ["Platform A", "Platform B"],
                },
              ]
            : []),
        ],
      };
    case "certifications":
      return {
        id: "sec-certifications",
        type: "certifications",
        title: "Certifications",
        entries: [
          {
            id: "cert-1",
            name: "Certification Name",
            issuer: "Issuing Organization",
            issueDate: "2025-01",
          },
        ],
      };
    case "awards":
      return {
        id: "sec-awards",
        type: "awards",
        title: isAcademic ? "Grants & Honors" : "Awards",
        entries: [
          {
            id: "aw-1",
            title: isAcademic ? "Fellowship or Grant Title" : "Award Title",
            issuer: "Organization",
            date: "2025-01",
          },
        ],
      };
    case "languages":
      return {
        id: "sec-languages",
        type: "languages",
        title: "Languages",
        entries: [
          {
            id: "lang-1",
            language: "English",
            proficiency: "fluent",
          },
        ],
      };
    case "volunteering":
      return {
        id: "sec-volunteering",
        type: "volunteering",
        title: "Volunteering",
        entries: [
          {
            id: "vol-1",
            organization: "Organization Name",
            role: "Volunteer Role",
            bullets: [],
          },
        ],
      };
    case "custom":
      return {
        id: "sec-custom",
        type: "custom",
        title: "Additional Information",
        entries: [
          {
            id: "cust-1",
            title: "Item Title",
            bullets: [],
          },
        ],
      };
  }
}

/**
 * Builds a clean, editable starter Master CV tailored to the user's onboarding
 * answers (track-appropriate section ordering, relevant regional placeholders,
 * and selected highlight sections) without fabricating personal career facts.
 */
export function createGuidedStarterDocument(
  answers: OnboardingProfileAnswers,
  userHints?: {
    fullName?: string | null;
    email?: string | null;
    headline?: string | null;
    location?: string | null;
  },
): CvDocument {
  const sectionTypes = buildSuggestedSections(answers);
  const headlineByField: Record<OnboardingProfileAnswers["field"], string> = {
    "engineering-ai": "Software & AI Engineer",
    "research-academia": "Researcher & Academic",
    "product-design": "Product & Design Specialist",
    "business-finance": "Strategy & Finance Professional",
    "healthcare-operations": "Healthcare & Operations Specialist",
    general: "Professional Resume",
  };

  return {
    schemaVersion: CV_SCHEMA_VERSION,
    basics: {
      fullName: userHints?.fullName?.trim() || "Your Full Name",
      headline:
        userHints?.headline?.trim() || headlineByField[answers.field],
      email: userHints?.email?.trim() || "you@example.com",
      phone: "",
      location: userHints?.location?.trim() || "",
      links: [],
    },
    sections: sectionTypes.map((type) => buildStarterSection(type, answers)),
  };
}
