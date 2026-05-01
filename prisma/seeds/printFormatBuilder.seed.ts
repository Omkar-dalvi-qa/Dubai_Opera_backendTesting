import { prisma } from '../../src/config/prisma';

export async function seedPrintFormatBuilder(
  organization_id: number,
  businessUnitIds: number[],
) {
  console.log('➡️ Seeding Print Formats (Receipt + Ticket)...');

  let createdCount = 0;
  let updatedCount = 0;

  for (const business_unit_id of businessUnitIds) {
    const formats = [
      {
        name: `Default Receipt - BU-${business_unit_id}`,
        format_type: 'receipt',
        paper_size: '80mm Receipt',
        paper_width: 80,
        paper_height: 200,
        html_content: `
            <!DOCTYPE html>
            <html>
            <head>
            <meta charset="UTF-8">
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">
            <title>Default Receipt - BU-${business_unit_id}</title>
            <style>
                @page { size: 80mm auto; margin: 0; }
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body {
                margin: 0;
                padding: 0;
                font-family: Courier Prime, monospace;
                background: #f5f5f5;
                overflow-x: hidden;
                }
                .print-container {
                width: 80mm;
                max-width: 80mm;
                margin: 0 auto;
                padding: 5mm 0mm 5mm 0mm;
                background: #ffffff;
                box-sizing: border-box;
                overflow-x: hidden;
                }
                .print-row {
                page-break-inside: avoid;
                width: 100%;
                max-width: 100%;
                box-sizing: border-box;
                }
            </style>
            </head>
            <body>
            <div class="print-container">
                
                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 64.42228190104167mm; width: 100%; min-width: 0; white-space: normal;">{{organization_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5.270052083333333px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: center; gap: 2mm; padding-left: 0mm; padding-right: 0mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">TRNNO</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{transaction_id}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 4.729947916666667px;
                    margin-left: 11.612727864583334mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 68.38727213541667mm; width: 100%; min-width: 0; white-space: normal;">{{pos_business_unit_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: bold;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 52.793017578124996mm; width: 100%; min-width: 0; white-space: normal;">TAX INVOICE</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 7px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: center; gap: 1mm; padding-left: 0mm; padding-right: 0mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">Order No: </span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{reservation_id}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 4.999999999999993px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Date & Time:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 47.80810546875mm; width: 100%; min-width: 0; white-space: normal;">{{transaction_datetime}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5.000000000000007px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">POS No:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 60.12685546875mm; width: 100%; min-width: 0; white-space: normal;">{{pos_terminal_id}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">User ID:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 57.62893880208333mm; width: 100%; min-width: 0; white-space: normal;">{{pos_user_id}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Name:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 64.09560546875mm; width: 100%; min-width: 0; white-space: normal;">{{customer_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Email:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 62.92060546875mm; width: 100%; min-width: 0; white-space: normal;">{{customer_email}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Phone:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 62.77268880208334mm; width: 100%; min-width: 0; white-space: normal;">{{customer_phone}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 6px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Payment Mode:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 45.72268880208333mm; width: 100%; min-width: 0; white-space: normal;">{{payment_mode}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 3px;
                    margin-left: 5mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="width: 100%; max-width: 100%;" data-table-placeholder="reservation_items"><div style="border-top: 1px dashed #000;"></div>
                        <div style="display: flex; font-size: 10pt; margin: 4px 0; align-items: center;">
                        <span style="width: 30px; flex-shrink: 0;">QTY</span>
                        <span style="flex: 1; padding: 0 6px; min-width: 0; white-space: nowrap;">ITEM DESCRIPTION</span>
                        <span style="width: 90px; text-align: right; flex-shrink: 0;">AMOUNT</span>
                        </div><div style="border-top: 1px dashed #000;"></div>__TABLE_ROWS_PLACEHOLDER__<div style="border-top: 1px dashed #000;"></div></div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: space-between; gap: 0mm; padding-left: 3mm; padding-right: 3mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">DISCOUNT</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{discount_total}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: space-between; gap: 0mm; padding-left: 3mm; padding-right: 3mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">TOTAL EXCL VAT</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{sub_total}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: space-between; gap: 0mm; padding-left: 3mm; padding-right: 3mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">VAT 5%</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{tax_total}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: space-between; gap: 0mm; padding-left: 3mm; padding-right: 3mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">TOTAL INCL VAT</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{grand_total}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 3px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                    <hr style="
                        width: 80mm;
                        max-width: 100%;
                        margin: 0;
                        border: none;
                        border-top: 1px dashed #000000;
                        padding: 0;
                        height: 0;
                    " />
                    
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 6px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: bold;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: space-between; gap: 0mm; padding-left: 3mm; padding-right: 3mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: bold; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">TOTAL</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{grand_total}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 2px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                    <hr style="
                        width: 80mm;
                        max-width: 100%;
                        margin: 0;
                        border: none;
                        border-top: 1px dashed #000000;
                        padding: 0;
                        height: 0;
                    " />
                    
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 6px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 69.07316080729167mm; width: 100%; min-width: 0; white-space: normal;">THANK YOU FOR VISITING US</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5.998990885416674px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 72.562353515625mm; width: 100%; min-width: 0; white-space: normal;">*** TERMS AND CONDITIONS ***</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 13.200227864583326px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 8pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 80mm; width: 100%; min-width: 0; white-space: normal;">1. Tickets can be used once only and may not be replaced, refunded or exchanged for any reason whatsoever, whether before or after the Ticket's expiry date.</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 0px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 8pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 80mm; width: 100%; min-width: 0; white-space: normal;">2. Please find the complete terms and conditions on At the Top website www.atthetop.ae</div>
                    </div>
                    
                </div>
                
            </div>
            </body>
            </html>
        `,
        elements: [{"id":"element-1770979172965","type":"text","x":15.577718098958332,"y":3,"rowId":"TW6S5SCE","maxWidth":64.42228190104167,"content":"{{organization_name}}","align":"center","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979527766","type":"key","x":0,"y":8,"rowId":"MRJ9HYLU","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"TRNNO","placeholder":"{{transaction_id}}","justifyContent":"center","gap":2,"paddingX":0}}},{"id":"element-1770979580887","type":"text","x":27.206982421875004,"y":18,"rowId":"50T6IM54","maxWidth":52.793017578124996,"align":"center","content":"TAX INVOICE","style":{"fontSize":11,"fontWeight":"bold","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979600487","type":"key","x":0,"y":23,"rowId":"OOGTQDTH","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"Order No: ","placeholder":"{{reservation_id}}","justifyContent":"center","gap":1,"paddingX":0}}},{"id":"element-1770979643391","type":"text","x":3,"y":30,"rowId":"AMXZ1FZG","maxWidth":77,"align":"custom","content":"Date & Time:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979686481","type":"text","x":3,"y":35,"rowId":"Y3QWUOBP","maxWidth":77,"align":"custom","content":"POS No:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979742148","type":"text","x":3,"y":40,"rowId":"27IDI9JD","maxWidth":77,"align":"custom","content":"User ID:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979771099","type":"text","x":3,"y":45,"rowId":"805XZA30","maxWidth":77,"align":"custom","content":"Name:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979779331","type":"text","x":3,"y":50,"rowId":"BZ9GAKQ5","maxWidth":77,"align":"custom","content":"Email:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979788799","type":"text","x":3,"y":55,"rowId":"IU544JOS","maxWidth":77,"align":"custom","content":"Phone:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979800297","type":"text","x":3,"y":60,"rowId":"P1APP1B4","maxWidth":77,"align":"custom","content":"Payment Mode:","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979815631","type":"text","x":32.19189453125,"y":30,"rowId":"AMXZ1FZG","maxWidth":47.80810546875,"content":"{{transaction_datetime}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979836320","type":"text","x":19.87314453125,"y":34.99999999999999,"rowId":"Y3QWUOBP","maxWidth":60.12685546875,"content":"{{pos_terminal_id}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979845076","type":"text","x":22.371061197916667,"y":40,"rowId":"27IDI9JD","maxWidth":57.62893880208333,"content":"{{pos_user_id}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979863110","type":"text","x":15.904394531249999,"y":45,"rowId":"805XZA30","maxWidth":64.09560546875,"content":"{{customer_name}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979882968","type":"text","x":17.07939453125,"y":50,"rowId":"BZ9GAKQ5","maxWidth":62.92060546875,"content":"{{customer_email}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979898428","type":"text","x":17.227311197916666,"y":55,"rowId":"IU544JOS","maxWidth":62.77268880208334,"content":"{{customer_phone}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979923776","type":"text","x":34.27731119791667,"y":60,"rowId":"P1APP1B4","maxWidth":45.72268880208333,"content":"{{payment_mode}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770979930746","type":"table","x":5,"y":66,"rowId":"E1156ZU3","width":70,"height":40,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{"source":"reservation_items"}},{"id":"element-1770979945070","type":"key","x":0,"y":109,"rowId":"R25JL4L7","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"DISCOUNT","placeholder":"{{discount_total}}","justifyContent":"space-between","gap":0,"paddingX":3}}},{"id":"element-1770980007127","type":"key","x":0,"y":114,"rowId":"7M316QLF","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"TOTAL EXCL VAT","placeholder":"{{sub_total}}","justifyContent":"space-between","gap":0,"paddingX":3}}},{"id":"element-1770980046373","type":"key","x":0,"y":119,"rowId":"US2PUY3Z","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"VAT 5%","placeholder":"{{tax_total}}","justifyContent":"space-between","gap":0,"paddingX":3}}},{"id":"element-1770980049437","type":"key","x":0,"y":124,"rowId":"XLFRGO0K","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"normal","color":"#000000"},"properties":{"keyValue":{"label":"TOTAL INCL VAT","placeholder":"{{grand_total}}","justifyContent":"space-between","gap":0,"paddingX":3}}},{"id":"element-1770980091779","type":"dashed_line","x":0,"y":129,"rowId":"I4M8H31R","width":80,"height":1,"align":"custom","content":"","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770980106237","type":"dashed_line","x":0,"y":138,"rowId":"YXVZIXNV","width":80,"height":1,"align":"custom","content":"","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770980112037","type":"key","x":0,"y":132,"rowId":"AM08SXVE","width":80,"align":"custom","style":{"fontSize":11,"fontWeight":"bold","color":"#000000"},"properties":{"keyValue":{"label":"TOTAL","placeholder":"{{grand_total}}","justifyContent":"space-between","gap":0,"paddingX":3}}},{"id":"element-1770980148039","type":"text","x":10.926839192708332,"y":140,"rowId":"57SAFANF","maxWidth":69.07316080729167,"align":"center","content":"THANK YOU FOR VISITING US","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770980176080","type":"text","x":7.437646484375001,"y":146,"rowId":"0J3JQJ3N","maxWidth":72.562353515625,"align":"center","content":"*** TERMS AND CONDITIONS ***","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770980202894","type":"text","x":0,"y":151.99899088541667,"rowId":"PTONS4JE","maxWidth":80,"align":"custom","content":"1. Tickets can be used once only and may not be replaced, refunded or exchanged for any reason whatsoever, whether before or after the Ticket's expiry date.","style":{"fontSize":8,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770980302358","type":"text","x":0,"y":165.19921875,"rowId":"1UC1OAPD","maxWidth":80,"align":"custom","content":"2. Please find the complete terms and conditions on At the Top website www.atthetop.ae","style":{"fontSize":8,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}},{"id":"element-1770981814543","type":"text","x":11.612727864583334,"y":13.270052083333333,"rowId":"UXTFBQ9S","maxWidth":68.38727213541667,"content":"{{pos_business_unit_name}}","align":"custom","style":{"fontSize":11,"fontWeight":"normal","textAlign":"left","color":"#000000"},"properties":{}}],
      },
      {
        name: `Default Ticket - BU-${business_unit_id}`,
        format_type: 'ticket',
        paper_size: '80mm Receipt',
        paper_width: 200,
        paper_height: 100,
        html_content: `
            <!DOCTYPE html>
            <html>
            <head>
            <meta charset="UTF-8">
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">
            <title>Default Ticket - BU-${business_unit_id}</title>
            <style>
                @page { size: 80mm auto; margin: 0; }
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body {
                margin: 0;
                padding: 0;
                font-family: Courier Prime, monospace;
                background: #f5f5f5;
                overflow-x: hidden;
                }
                .print-container {
                width: 80mm;
                max-width: 80mm;
                margin: 0 auto;
                padding: 5mm 0mm 5mm 0mm;
                background: #ffffff;
                box-sizing: border-box;
                overflow-x: hidden;
                }
                .print-row {
                page-break-inside: avoid;
                width: 100%;
                max-width: 100%;
                box-sizing: border-box;
                }
            </style>
            </head>
            <body>
            <div class="print-container">
                
                <div class="print-row"
                    style="
                    margin-bottom: 6px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 64.42228190104167mm; width: 100%; min-width: 0; white-space: normal;">{{organization_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 6px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 65.58396809895834mm; width: 100%; min-width: 0; white-space: normal;">{{business_unit_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                display: flex; justify-content: center; gap: 2mm; padding-left: 0mm; padding-right: 0mm; width: 80mm; max-width: 100%; min-width: 0; box-sizing: border-box;">
                            <span style="font-weight: normal; padding-right: 5px; white-space: nowrap; flex-shrink: 0;">TRNN</span>
                            <span style="word-wrap: break-word; overflow-wrap: break-word; white-space: normal; min-width: 0; text-align: right;">{{transaction_id}}</span>
                        </div>
                        
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 3px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                    <hr style="
                        width: 80mm;
                        max-width: 100%;
                        margin: 0;
                        border: none;
                        border-top: 1px dashed #000000;
                        padding: 0;
                        height: 0;
                    " />
                    
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Event Name:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 51mm; width: 100%; min-width: 0; white-space: normal;">{{product_name}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Event Date:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 51mm; width: 100%; min-width: 0; white-space: normal;">{{schedule_date}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 5px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Event Time:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 51mm; width: 100%; min-width: 0; white-space: normal;">{{schedule_start_time}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 10px;
                    margin-left: 3mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 77mm; width: 100%; min-width: 0; white-space: normal;">Item Name:</div>
                    </div>
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        flex: 1; min-width: 0;
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: normal;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 51mm; width: 100%; min-width: 0; white-space: normal;">{{item_name_with_quantity}}</div>
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 21.554166666666674px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                        <div
                        style="
                            width: 50mm;
                            height: 20mm;
                            margin: 0 auto;
                            border: 1px dashed #000;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            font-size: 10pt;
                            font-weight: bold;
                            color: #000;
                            box-sizing: border-box;
                        "
                        data-barcode-placeholder="{{reservation_id}}"
                        >
                        BARCODE
                        </div>
                    
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 2px;
                    margin-left: 0mm;
                    display: flex;
                    flex-direction: row;
                    justify-content: flex-start;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        
                    <hr style="
                        width: 80mm;
                        max-width: 100%;
                        margin: 0;
                        border: none;
                        border-top: 1px dashed #000000;
                        padding: 0;
                        height: 0;
                    " />
                    
                    </div>
                    
                </div>
                

                <div class="print-row"
                    style="
                    margin-bottom: 0px;
                    
                    display: flex;
                    flex-direction: row;
                    justify-content: center;
                    gap: 5px;
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    ">
                    
                    <div style="
                        display: inline-block;
                        vertical-align: top;
                        
                        max-width: 100%;
                    ">
                        <div style="
                font-size: 11pt;
                line-height: 1.2;
                font-weight: bold;
                font-style: normal;
                text-align: left;
                color: #000000;
                opacity: 1;
                word-wrap: break-word;
                overflow-wrap: break-word;
                max-width: 69.07316080729167mm; width: 100%; min-width: 0; white-space: normal;">** THIS IS YOUR TICKET **</div>
                    </div>
                    
                </div>
                
            </div>
            </body>
            </html>
        `,
        elements: [
            {
                "id": "bg",
                "type": "background_image",
                "x": 0,
                "y": 0,
                "width": 150,
                "height": 100,
                "style": {
                "opacity": 0.6
                },
                "properties": {
                "src": "https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/screenshot-2026-04-28-163340-1777455352070-73010350.png"
                }
            },
            {
                "id": "logo",
                "type": "image",
                "x": 5,
                "y": 5,
                "width": 20,
                "height": 20,
                "properties": {
                "src": "https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/dubai_opera_logo-1777455411101-627876222.png"
                }
            },
            {
                "id": "title1",
                "type": "dynamic_value",
                "x": 0,
                "y": 10,
                "width": 150,
                "style": {
                "fontSize": 14,
                "fontWeight": "bold",
                "textAlign": "center"
                },
                "properties": {
                "dynamicKey": "product_business_unit_name"
                }
            },
            {
                "id": "title2",
                "type": "text",
                "x": 0,
                "y": 20,
                "width": 150,
                "content": "PRESENTS",
                "style": {
                "fontSize": 8,
                "textAlign": "center"
                }
            },
            {
                "id": "title3",
                "type": "dynamic_value",
                "x": 0,
                "y": 28,
                "width": 150,
                "style": {
                "fontSize": 16,
                "fontWeight": "bold",
                "textAlign": "center"
                },
                "properties": {
                "dynamicKey": "product_name"
                }
            },
            {
                "id": "desc1",
                "type": "text",
                "x": 0,
                "y": 40,
                "width": 150,
                "content": "Latecomers will only be allowed during intermission",
                "style": {
                "fontSize": 7,
                "textAlign": "center"
                }
            },
            {
                "id": "desc2",
                "type": "text",
                "x": 0,
                "y": 46,
                "width": 150,
                "content": "DOORS WILL OPEN 30 MINS PRIOR TO THE SHOW",
                "style": {
                "fontSize": 7,
                "textAlign": "center"
                }
            },
            {
                "id": "line_top",
                "type": "dotted_line",
                "x": 10,
                "y": 54,
                "width": 130
            },
            {
                "id": "schedule_time",
                "type": "dynamic_value",
                "x": 0,
                "y": 58,
                "width": 150,
                "style": {
                "fontSize": 10,
                "fontWeight": "bold",
                "textAlign": "center"
                },
                "properties": {
                "dynamicKey": "schedule_date_time"
                }
            },
            {
                "id": "line_bottom",
                "type": "dotted_line",
                "x": 10,
                "y": 64,
                "width": 130
            },
            {
                "id": "category",
                "type": "dynamic_value",
                "x": 0,
                "y": 68,
                "width": 150,
                "style": {
                "fontSize": 10,
                "textAlign": "center"
                },
                "properties": {
                "dynamicKey": "ticket_class_name"
                }
            },
            {
                "id": "door_label",
                "type": "text",
                "x": 20,
                "y": 75,
                "content": "DOOR",
                "style": {
                "fontSize": 7
                }
            },
            {
                "id": "door_value",
                "type": "dynamic_value",
                "x": 20,
                "y": 82,
                "width": 30,
                "style": {
                "fontSize": 9,
                "fontWeight": "bold"
                },
                "properties": {
                "dynamicKey": "gate_name"
                }
            },
            {
                "id": "section_label",
                "type": "text",
                "x": 60,
                "y": 75,
                "content": "SECTION",
                "style": {
                "fontSize": 7
                }
            },
            {
                "id": "section_value",
                "type": "dynamic_value",
                "x": 60,
                "y": 82,
                "width": 60,
                "style": {
                "fontSize": 9,
                "fontWeight": "bold"
                },
                "properties": {
                "dynamicKey": "zone_name"
                }
            },
            {
                "id": "seat_label",
                "type": "text",
                "x": 120,
                "y": 75,
                "content": "SEAT",
                "style": {
                "fontSize": 7
                }
            },
            {
                "id": "seat_value",
                "type": "dynamic_value",
                "x": 120,
                "y": 82,
                "width": 30,
                "style": {
                "fontSize": 9,
                "fontWeight": "bold"
                },
                "properties": {
                "dynamicKey": "seat"
                }
            },
            {
                "id": "cut",
                "type": "dashed_line",
                "x": 150,
                "y": 0,
                "width": 100,
                "properties": {
                "vertical": true
                }
            },
            {
                "id": "qr",
                "type": "qrcode",
                "x": 165,
                "y": 10,
                "width": 25,
                "height": 25,
                "properties": {
                "dynamicKey": "reservation_id"
                }
            },
            {
                "id": "label_booking",
                "type": "text",
                "x": 160,
                "y": 85,
                "width": 60,
                "content": "Booking No:",
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270
                }
            },
            {
                "id": "value_booking",
                "type": "dynamic_value",
                "x": 160,
                "y": 65,
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270,
                "dynamicKey": "reservation_id"
                }
            },
            {
                "id": "label_date",
                "type": "text",
                "x": 163,
                "y": 85,
                "width": 60,
                "content": "Purchased on:",
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270
                }
            },
            {
                "id": "value_date",
                "type": "dynamic_value",
                "x": 163,
                "y": 65,
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270,
                "dynamicKey": "purchased_on"
                }
            },
            {
                "id": "lable_seller",
                "type": "text",
                "x": 166,
                "y": 85,
                "width": 60,
                "content": "Seller:",
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270
                }
            },
            {
                "id": "seller_value",
                "type": "dynamic_value",
                "x": 166,
                "y": 65,
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270,
                "dynamicKey": "user_name"
                }
            },
            {
                "id": "label_pax",
                "type": "text",
                "x": 169,
                "y": 85,
                "width": 60,
                "content": "PAX:",
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270
                }
            },
            {
                "id": "value_pax",
                "type": "text",
                "x": 169,
                "y": 65,
                "content": "1",
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270
                }
            },
            {
                "id": "lable_price",
                "type": "dynamic_value",
                "x": 172,
                "y": 85,
                "width": 60,
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270,
                "dynamicKey": "currency_code"
                }
            },
            {
                "id": "value_price",
                "type": "dynamic_value",
                "x": 172,
                "y": 65,
                "style": {
                "fontSize": 7
                },
                "properties": {
                "rotate": true,
                "degree": 270,
                "dynamicKey": "unit_price"
                }
            }
        ]
     },
    ];

    for (const format of formats) {
      try {
        const existing = await prisma.print_format_builder.findFirst({
          where: {
            organization_id,
            business_unit_id,
            format_type: format.format_type,
            is_deleted: false,
          },
          select: { id: true },
        });

        const data = {
          organization_id,
          business_unit_id,
          name: format.name,
          format_type: format.format_type,
          paper_size: format.paper_size,
          paper_width: format.paper_width,
          paper_height: format.paper_height,
          font_family: 'Courier Prime',
          html_content: format.html_content,
          elements: format.elements,
          is_active: true,
          is_deleted: false,
          created_by: 'SYSTEM_SEED',
        };

        if (existing) {
          await prisma.print_format_builder.update({
            where: { id: existing.id },
            data,
          });
          updatedCount++;
        } else {
          await prisma.print_format_builder.create({
            data,
          });
          createdCount++;
        }
      } catch (error) {
        console.error(
          `❌ Error seeding ${format.format_type} for BU ${business_unit_id}:`,
          error,
        );
      }
    }
  }

  console.log(
    `✅ Print Formats seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}
