// proposals.js
// Тут ти просто додаєш/міняєш пропозали під клієнтів

module.exports = [
  {
    "id": "ivan-001",
    "clientName": "Іван",
    "title": "Підтримка сайту (1 місяць, без продовження)",
    "description": "Щомісячна підтримка сайту протягом 1 місяця: дрібні правки, консультації, моніторинг.",
    "amountNet": 1000,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 1,
    "trialDays": 0
  },
  {
    "id": "olya-002",
    "clientName": "Оля",
    "title": "Підтримка сайту (довгострокова)",
    "description": "Щомісячна підтримка сайту без фіксованого кінця. Автоматичні списання щомісяця.",
    "amountNet": 500,
    "currency": "usd",
    "recurring": false
  },
  {
    "id": "petro-003",
    "clientName": "Петро",
    "title": "Разова розробка лендингу",
    "description": "Одноразова оплата за розробку лендингу: дизайн, верстка, базове SEO.",
    "amountNet": 1200,
    "currency": "usd",
    "recurring": false
  },
  {
    "id": "client-4months",
    "clientName": "John (4 months)",
    "title": "4-Month Marketing Package",
    "description": "Monthly marketing services for 4 months. Auto-cancels after 4 payments.",
    "amountNet": 20000,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 4,
    "trialDays": 0
  },
  {
    "id": "client-6months",
    "clientName": "Maria (6 months)",
    "title": "6-Month SEO Campaign",
    "description": "Professional SEO services for 6 months. Subscription ends automatically.",
    "amountNet": 30000,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 6,
    "trialDays": 0
  },
  {
    "id": "client-unlimited",
    "clientName": "Alex (unlimited)",
    "title": "Ongoing Support Subscription",
    "description": "Monthly support with no end date. Continues until manually cancelled.",
    "amountNet": 15000,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 0,
    "trialDays": 0
  },
  {
    "id": "098765",
    "clientName": "waleed",
    "title": "editing",
    "description": "tyu",
    "amountNet": 5600,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 1,
    "trialDays": 0
  },
  {
    "id": "zain567",
    "clientName": "Waleed Asif",
    "title": "coach",
    "description": "traning",
    "amountNet": 56700,
    "currency": "usd",
    "recurring": true,
    "interval": "month",
    "cancellationMonths": 3,
    "trialDays": 0
  }
];
