# Terminal/POS System Documentation

The terminal/POS system allows you to manage Point of Sale terminals, associate them with sub-locations, and track which devices (printers, scanners, etc.) each terminal uses.

## Model Structure

### Terminal Model

```prisma
model terminal {
  id              String   @id @default(uuid())
  sub_location_id String   // Associated sub-location
  name            String   // Terminal name (e.g., "Main Counter POS")
  code            String?  @unique // Terminal identifier (e.g., "POS-001")
  terminal_type   String?  // POS | KIOSK | MOBILE | TABLET
  ip_address      String?  // Network IP address
  mac_address     String?  // MAC address
  serial_number   String?  @unique // Hardware serial number
  status          String   @default("ACTIVE") // ACTIVE | INACTIVE | MAINTENANCE | OFFLINE
  last_sync_at    DateTime? // Last synchronization timestamp
  api_key         String?  @unique // API key for terminal authentication
  configuration   Json?    // Terminal-specific settings
  active          Boolean  @default(true)
  is_deleted      Boolean  @default(false)
  
  sub_location    sub_location @relation(...)
  devices         terminal_device[] // Devices used by this terminal
  transactions    transaction_master[] // Transactions from this terminal
  print_jobs      print_job[] // Print jobs from this terminal
}
```

### Terminal Device Model

```prisma
model terminal_device {
  id              String   @id @default(uuid())
  terminal_id     String   // Terminal using this device
  printer_device_id String // Device being used
  device_role     String   // RECEIPT_PRINTER | WRISTBAND_PRINTER | SCANNER | DISPLAY
  is_primary      Boolean  @default(false) // Primary device for this role
  active          Boolean  @default(true)
  is_deleted      Boolean  @default(false)
  
  terminal        terminal @relation(...)
  printer_device  printer_device @relation(...)
}
```

## Usage Examples

### Example 1: Create a Terminal at a Sub-Location

```typescript
// Create a POS terminal at a specific sub-location
const terminal = await prisma.terminal.create({
  data: {
    sub_location_id: "sub-loc-123",
    name: "Main Counter POS",
    code: "POS-001",
    terminal_type: "POS",
    ip_address: "192.168.1.100",
    mac_address: "00:1B:44:11:3A:B7",
    serial_number: "SN-123456789",
    status: "ACTIVE",
    api_key: "term_api_key_abc123",
    active: true
  }
});
```

### Example 2: Associate Devices to Terminal

```typescript
// Associate a receipt printer with terminal
await prisma.terminal_device.create({
  data: {
    terminal_id: "terminal-123",
    printer_device_id: "printer-thermal-001",
    device_role: "RECEIPT_PRINTER",
    is_primary: true, // Primary receipt printer
    active: true
  }
});

// Associate a wristband printer
await prisma.terminal_device.create({
  data: {
    terminal_id: "terminal-123",
    printer_device_id: "printer-boca-001",
    device_role: "WRISTBAND_PRINTER",
    is_primary: true, // Primary wristband printer
    active: true
  }
});

// Associate a scanner (if printer_device supports scanner role)
await prisma.terminal_device.create({
  data: {
    terminal_id: "terminal-123",
    printer_device_id: "scanner-001",
    device_role: "SCANNER",
    is_primary: true,
    active: true
  }
});
```

### Example 3: Get Terminal with All Devices

```typescript
const terminalWithDevices = await prisma.terminal.findUnique({
  where: { id: "terminal-123" },
  include: {
    sub_location: {
      include: {
        location: {
          include: {
            business_unit: true
          }
        }
      }
    },
    devices: {
      where: { active: true, is_deleted: false },
      include: {
        printer_device: true
      }
    }
  }
});

// Access devices
terminalWithDevices.devices.forEach(device => {
  console.log(`${device.device_role}: ${device.printer_device.name}`);
  // Output: RECEIPT_PRINTER: Thermal Printer 001
  //         WRISTBAND_PRINTER: Boca Printer 001
});
```

### Example 4: Get Primary Receipt Printer for Terminal

```typescript
const receiptPrinter = await prisma.terminal_device.findFirst({
  where: {
    terminal_id: "terminal-123",
    device_role: "RECEIPT_PRINTER",
    is_primary: true,
    active: true,
    is_deleted: false
  },
  include: {
    printer_device: true
  }
});

// Use the printer for print jobs
if (receiptPrinter) {
  await prisma.print_job.create({
    data: {
      terminal_id: "terminal-123",
      printer_id: receiptPrinter.printer_device_id,
      template_id: "receipt-template-001",
      transaction_id: transactionId,
      document_type: "RECEIPT",
      status: "QUEUED"
    }
  });
}
```

### Example 5: Create Transaction from Terminal

```typescript
const transaction = await prisma.transaction_master.create({
  data: {
    organization_id: 1,
    business_unit_id: "bu-123",
    location_id: "loc-123",
    terminal_id: "terminal-123", // Link to terminal
    transaction_code: "TXN-2024-001",
    source_channel: "POS",
    total_amount: 1000,
    net_amount: 1000,
    status: "PENDING"
  }
});
```

### Example 6: Get All Terminals for a Sub-Location

```typescript
const terminals = await prisma.terminal.findMany({
  where: {
    sub_location_id: "sub-loc-123",
    active: true,
    is_deleted: false
  },
  include: {
    devices: {
      where: { active: true },
      include: {
        printer_device: true
      }
    }
  }
});
```

### Example 7: Terminal Status Management

```typescript
// Set terminal to maintenance mode
await prisma.terminal.update({
  where: { id: "terminal-123" },
  data: {
    status: "MAINTENANCE",
    updated_by: "admin-123"
  }
});

// Mark terminal as offline
await prisma.terminal.update({
  where: { id: "terminal-123" },
  data: {
    status: "OFFLINE",
    last_sync_at: new Date()
  }
});

// Reactivate terminal
await prisma.terminal.update({
  where: { id: "terminal-123" },
  data: {
    status: "ACTIVE",
    last_sync_at: new Date()
  }
});
```

### Example 8: Terminal Configuration (JSON)

```typescript
const terminal = await prisma.terminal.create({
  data: {
    sub_location_id: "sub-loc-123",
    name: "Kiosk Terminal",
    code: "KIOSK-001",
    terminal_type: "KIOSK",
    configuration: {
      "auto_print": true,
      "default_printer": "RECEIPT_PRINTER",
      "display_settings": {
        "language": "en",
        "theme": "dark"
      },
      "payment_methods": ["CASH", "CARD", "UPI"],
      "receipt_settings": {
        "print_automatically": true,
        "number_of_copies": 1
      },
      "timeout_settings": {
        "session_timeout_seconds": 300,
        "inactivity_timeout_seconds": 60
      }
    },
    active: true
  }
});
```

## Device Roles

### Common Device Roles

1. **RECEIPT_PRINTER**: Primary printer for transaction receipts
2. **WRISTBAND_PRINTER**: Printer for wristbands (BOCA type)
3. **SCANNER**: Barcode/QR code scanner
4. **DISPLAY**: Customer-facing display screen
5. **CARD_READER**: Payment card reader
6. **CASH_DRAWER**: Cash drawer controller

### Multiple Devices Per Role

A terminal can have multiple devices of the same role, with one marked as primary:

```typescript
// Primary receipt printer
await prisma.terminal_device.create({
  data: {
    terminal_id: "terminal-123",
    printer_device_id: "printer-main",
    device_role: "RECEIPT_PRINTER",
    is_primary: true
  }
});

// Backup receipt printer
await prisma.terminal_device.create({
  data: {
    terminal_id: "terminal-123",
    printer_device_id: "printer-backup",
    device_role: "RECEIPT_PRINTER",
    is_primary: false
  }
});
```

## Query Patterns

### Pattern 1: Get Terminal Devices by Role

```typescript
async function getTerminalDevicesByRole(terminalId: string, role: string) {
  return prisma.terminal_device.findMany({
    where: {
      terminal_id: terminalId,
      device_role: role,
      active: true,
      is_deleted: false
    },
    include: {
      printer_device: true
    },
    orderBy: {
      is_primary: "desc" // Primary devices first
    }
  });
}

// Usage
const receiptPrinters = await getTerminalDevicesByRole("terminal-123", "RECEIPT_PRINTER");
```

### Pattern 2: Get All Active Terminals with Device Count

```typescript
const terminals = await prisma.terminal.findMany({
  where: {
    active: true,
    is_deleted: false,
    status: "ACTIVE"
  },
  include: {
    sub_location: {
      include: {
        location: true
      }
    },
    _count: {
      select: {
        devices: {
          where: { active: true }
        }
      }
    }
  }
});
```

### Pattern 3: Get Terminal Statistics

```typescript
const terminalStats = await prisma.terminal.findUnique({
  where: { id: "terminal-123" },
  include: {
    _count: {
      select: {
        transactions: true,
        print_jobs: {
          where: {
            status: "SUCCESS"
          }
        },
        devices: {
          where: { active: true }
        }
      }
    }
  }
});
```

## Terminal Status Values

- **ACTIVE**: Terminal is operational and ready
- **INACTIVE**: Terminal is disabled but not deleted
- **MAINTENANCE**: Terminal is under maintenance
- **OFFLINE**: Terminal is not connected/synced

## Best Practices

1. **Unique Codes**: Always use unique terminal codes for easy identification
2. **API Keys**: Generate secure API keys for terminal authentication
3. **Device Roles**: Use consistent device role names across all terminals
4. **Primary Devices**: Mark one device as primary per role for default behavior
5. **Status Tracking**: Update `last_sync_at` when terminal syncs with server
6. **Configuration**: Store terminal-specific settings in `configuration` JSON field
7. **Soft Delete**: Use `is_deleted` flag instead of hard deletion
8. **Relationships**: Always link transactions and print jobs to terminals for audit trail

## Relationship Flow

```
sub_location
  └── terminal (POS/Kiosk)
      ├── terminal_device (device associations)
      │   └── printer_device (actual device)
      ├── transaction_master (transactions from terminal)
      └── print_job (print jobs from terminal)
```

This structure allows you to:
- Track which terminal processed each transaction
- Know which devices each terminal uses
- Manage terminal status and configuration
- Maintain audit trails for all terminal activities

