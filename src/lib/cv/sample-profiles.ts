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
            "Machine learning and distributed systems engineer with 7+ years designing low-latency retrieval pipelines, model serving platforms, and reliable TypeScript/Python backends serving 14M+ monthly requests.",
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
            "Architected a hybrid vector + BM25 search service in Python and Rust, reducing p99 retrieval latency from 290ms to 64ms across 80M indexed documents.",
            "Built automated evaluation harnesses and canary rollout gates for 12 production ranking models, cutting regression incidents by 72%.",
            "Mentored 4 platform engineers and led quarterly inference cost optimization saving $410K annually in GPU compute.",
          ],
        },
        {
          id: "eng-exp-2",
          company: "Brightline Analytics",
          role: "Software Engineer, Backend & Data",
          location: "Chicago, IL",
          startDate: "2019-07",
          endDate: "2023-02",
          bullets: [
            "Designed event-driven PostgreSQL and Kafka ingestion pipelines processing 1.4B telemetry events per day with 99.97% delivery SLA.",
            "Shipped a multi-tenant TypeScript API gateway with fine-grained RBAC and audit trails adopted by 180+ enterprise customers.",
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
          name: "TraceBench — Deterministic Retrieval Evaluator",
          role: "Creator & Maintainer",
          startDate: "2025-01",
          endDate: "2026-02",
          url: "https://github.com/nadiarahman-dev/tracebench",
          technologies: ["Python", "PostgreSQL", "pgvector", "FastAPI", "Docker"],
          bullets: [
            "Open-source benchmark suite comparing dense, sparse, and hybrid retrieval pipelines with reproducible recall@k and latency histograms.",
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
            "Lightweight routing proxy supporting request batching, circuit breaking, and structured latency telemetry with sub-4ms overhead.",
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
          category: "ML & Data Systems",
          skills: ["PyTorch", "pgvector", "Kafka", "Ray", "ONNX Runtime"],
        },
        {
          id: "eng-sk-3",
          category: "Infrastructure",
          skills: ["PostgreSQL", "Docker", "Kubernetes", "AWS", "Terraform"],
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
            "Demonstrates a 24% improvement in out-of-distribution perturbation recall across four human atlas benchmarks.",
        },
        {
          id: "acad-pub-2",
          title:
            "Structure-Aware Uncertainty Quantification in Protein Binding Affinity Models",
          publisher: "ICML Workshop on Computational Biology (Spotlight)",
          date: "2024-07",
          authors: ["H. Lindholm", "A. Novak"],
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
            "Built reproducible Snakemake and JAX pipelines benchmarking 9 latent-space alignment algorithms on 2.2M cells.",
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
      ],
    },
    {
      id: "sample-acad-skills",
      type: "skills",
      title: "Methods & Tools",
      entries: [
        {
          id: "acad-sk-1",
          category: "Statistical & ML Methods",
          skills: ["PyTorch Geometric", "JAX", "Bayesian Inference", "Scanpy"],
        },
        {
          id: "acad-sk-2",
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
            "Product designer and systems thinker with 8 years turning complex B2B workflows into calm, accessible web applications. Led design systems adopted by 45+ engineers and increased self-serve activation by 31%.",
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
            "Redesigned treasury onboarding and multi-currency reconciliation workflows, boosting 14-day team activation from 48% to 63%.",
            "Founded the accessible Atlas Design System (WCAG 2.2 AA) with tokenized Figma libraries synced to React/Tailwind primitives.",
            "Partnered with PM and Engineering directors on quarterly roadmap discovery and 60+ moderated customer usability sessions.",
          ],
        },
        {
          id: "pd-exp-2",
          company: "Cinder Studio",
          role: "Senior Product Designer",
          location: "Paris, France",
          startDate: "2019-01",
          endDate: "2022-04",
          bullets: [
            "Owned end-to-end UX for collaborative analytics notebooks used by 90,000+ weekly active analysts across Europe.",
            "Cut chart configuration time in half through progressive disclosure and keyboard-first command workflows.",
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
            "Unified 3 legacy product suites onto 42 accessible components, cutting UI QA regressions by 58%.",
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
            "WCAG Accessibility",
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
          bullets: [],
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
            "Finance and strategy executive with 11+ years scaling SaaS and industrial platforms from $65M to $340M ARR. Proven record in board reporting, M&A execution, capital allocation, and cross-functional margin expansion.",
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
            "Directed annual operating plan, 3-year rolling forecasts, and quarterly board packages across 4 North American business units ($340M ARR).",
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
      ],
    },
    {
      id: "sample-biz-edu",
      type: "education",
      title: "Education",
      entries: [
        {
          id: "biz-edu-1",
          institution: "Rotman School of Management, University of Toronto",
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
          category: "Analytics & Platforms",
          skills: ["SQL", "Anaplan", "NetSuite", "Power BI", "Financial Modeling"],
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
            "Computer Science graduate focused on full-stack web engineering, distributed systems, and developer tooling. Shipped production TypeScript services during summer internship and built open-source study tools used by 1,200+ students.",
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
            "Relevant Coursework: Distributed Systems, Database Internals, Operating Systems, Machine Learning, Web Security.",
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
            "Built an interactive DAG schedule planner validating degree constraints across 2,400 university courses with 1,200+ active student users.",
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
            "Implemented Raft leader election, log compaction, and linearizable reads surviving minority node partitions in chaos tests.",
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
            "Wrote 48 Playwright and unit tests expanding critical checkout API coverage from 61% to 92%.",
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
          category: "Frameworks & Data",
          skills: ["React", "Next.js", "Node.js", "PostgreSQL", "Docker", "Git"],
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
      ],
    },
  ],
};

export const SAMPLE_PROFILES: readonly SampleCvProfile[] = [
  {
    id: "engineering-ai",
    label: "Software & AI Engineer",
    shortLabel: "Engineering / AI",
    tagline: "Experience, technical projects, multi-group skills & cloud certs",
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
    tagline: "Design systems impact, case studies & core competencies",
    document: PRODUCT_DESIGN_DOC,
  },
  {
    id: "business-finance",
    label: "Business & Executive",
    shortLabel: "Business / Exec",
    tagline: "Executive summary, P&L impact metrics, MBA & CFA credentials",
    document: BUSINESS_FINANCE_DOC,
  },
  {
    id: "student-grad",
    label: "Student & Graduate",
    shortLabel: "Student / Grad",
    tagline: "Education-first, capstone projects, internship & honors",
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
      location:
        userHints?.location?.trim() ||
        (answers.country === "us-ca"
          ? "City, State"
          : answers.country === "uk-ie"
            ? "London, UK"
            : answers.country === "eu-dach"
              ? "City, Country"
              : "City, Country"),
      links: [],
    },
    sections: sectionTypes.map((type) => buildStarterSection(type, answers)),
  };
}
