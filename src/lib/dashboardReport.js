export async function generateDashboardReport({
  organizationLabel,
  currentTime,
  selectedBuilding,
  timeRange,
  userName,
  userRole,
  metrics,
  alerts,
}) {
  try {
    const jsPDFModule = await import('jspdf');
    const autoTableModule = await import('jspdf-autotable');

    const jsPDF = jsPDFModule.default || jsPDFModule.jsPDF;
    const autoTable = autoTableModule.default || autoTableModule;
    const doc = new jsPDF('p', 'mm', 'a4');
    const todayStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    doc.setFillColor(11, 23, 39);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('CampusTwin EnergyMind', 14, 13);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(organizationLabel, 14, 21);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(`Generated: ${todayStr} ${currentTime}`, 196, 21, { align: 'right' });
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Executive Dashboard Summary', 14, 38);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Building filter: ${selectedBuilding} | Period: ${timeRange} | User: ${userName} (${userRole.toUpperCase()})`,
      14,
      44
    );
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 48, 196, 48);
    doc.setFillColor(248, 250, 252);
    doc.rect(14, 52, 56, 18, 'F');
    doc.rect(77, 52, 56, 18, 'F');
    doc.rect(140, 52, 56, 18, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Estimated Energy (${timeRange})`, 18, 57);
    doc.text('Average Power Load', 81, 57);
    doc.text('Average Occupancy', 144, 57);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${metrics.estimatedDailyEnergyKwh} kWh`, 18, 65);
    doc.text(`${metrics.totalPowerKw} kW`, 81, 65);
    doc.text(`${metrics.totalOccupants} occupants`, 144, 65);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('1. Building Snapshots', 14, 78);

    const buildingHeaders = [[
      'Building Name',
      'Occupancy Rate',
      'Power Consumption',
      'Rooms Reporting',
    ]];
    const reportBuildings =
      selectedBuilding === 'All'
        ? metrics.buildingSnapshots
        : metrics.buildingSnapshots.filter(
            (building) => building.code === selectedBuilding
          );
    const buildingRows = reportBuildings.map((building) => [
      building.name,
      `${building.occupancyPct}% occupied`,
      `${building.powerKw} kW`,
      building.totalRooms > 0
        ? `${building.roomsReporting}/${building.totalRooms}`
        : `${building.roomsReporting} reporting`,
    ]);

    if (!buildingRows.length) {
      buildingRows.push(['—', '—', '—', 'No data']);
    }

    autoTable(doc, {
      startY: 82,
      head: buildingHeaders,
      body: buildingRows,
      theme: 'grid',
      headStyles: {
        fillColor: [11, 23, 39],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14 },
    });

    let currentY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. Recent Campus Alerts', 14, currentY);

    const alertHeaders = [[
      'Alert Code',
      'Location',
      'Type / Anomaly',
      'Severity',
      'Status',
    ]];
    const alertRows = alerts.map((alert) => {
      const buildingName = alert.rooms?.floors?.buildings?.name || 'Campus';
      const floorName = alert.rooms?.floors?.name || 'Floor';
      const roomName = alert.rooms?.room_number || '—';

      return [
        `ALT-${String(alert.id).padStart(4, '0')}`,
        `${buildingName} · ${floorName} / ${roomName}`,
        alert.message || alert.alert_type || 'Campus alert',
        alert.severity || '—',
        alert.status || '—',
      ];
    });

    if (!alertRows.length) {
      alertRows.push(['—', '—', 'No current alerts', '—', '—']);
    }

    autoTable(doc, {
      startY: currentY + 4,
      head: alertHeaders,
      body: alertRows,
      theme: 'grid',
      headStyles: {
        fillColor: [220, 38, 38],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      alternateRowStyles: {
        fillColor: [254, 242, 242],
      },
      margin: { left: 14, right: 14 },
    });

    doc.save(
      `Dashboard_Report_${selectedBuilding}_${todayStr.replace(/\s+/g, '_')}.pdf`
    );
  } catch (error) {
    console.error('Error generating PDF:', error);
  }
}
