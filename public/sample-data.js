// Made-up records for the sample view, and for filling a new account.
const SAMPLE = (() => {
  const rows = (cols, list) => list.map(r => Object.fromEntries(cols.split(' ').map((c, i) => [c, r[i]])));
  return {
    user: rows('userID name phoneNo Email', [
      [1, 'Bilal Aslam', '03000000001', 'bilal@example.com'], [2, 'Usman Tariq', '03000000002', 'usman@example.com'],
      [3, 'Kamran Shah', '03000000003', 'kamran@example.com'], [4, 'Rabia Noor', '03000000004', 'rabia@example.com'],
      [5, 'Ayesha Siddiqui', '03000000005', 'ayesha@example.com'], [6, 'Hamza Iqbal', '03000000006', 'hamza@example.com'],
      [7, 'Zainab Farooq', '03000000007', 'zainab@example.com'], [8, 'Danish Mehmood', '03000000008', 'danish@example.com'],
      [9, 'Mehak Javed', '03000000009', 'mehak@example.com']]),
    driver: rows('driverID license insurance_doc availability driver_rating Current_Location userID', [
      [1, 'LHR-20418', 'INS-7731', 1, '4.80', 'Gulberg III', 1], [2, 'LHR-19872', 'INS-7746', 1, '4.60', 'Johar Town', 2],
      [3, 'LHR-22105', 'INS-7802', 0, '4.35', 'Raiwind Road', 3], [4, 'LHR-23340', 'INS-7815', 1, '4.92', 'DHA Phase 5', 4]]),
    passenger: rows('passengerID location passenger_rating payment_preference userID', [
      [1, 'DHA Phase 6', '4.90', 'Card', 5], [2, 'Wapda Town', '4.70', 'Cash', 6], [3, 'Model Town', '4.85', 'Mobile wallet', 7],
      [4, 'Bahria Orchard', '4.40', 'Cash', 8], [5, 'Askari 11', '5.00', 'Card', 9]]),
    vehicle: rows('vehicleID model capacity availability vehicle_type Child_seat driverID', [
      [1, 'Honda City 2021', 4, 1, 'Sedan', 0, 1], [2, 'Suzuki Alto 2022', 4, 1, 'Hatchback', 0, 2],
      [3, 'Toyota Corolla 2019', 4, 0, 'Sedan', 1, 3], [4, 'Changan Karvaan 2023', 7, 1, 'Van', 1, 4]]),
    promotion: rows('promotionID promo_code discount_percent valid_from valid_to description status', [
      [1, 'NONE', '0.00', '2026-01-01', '2027-12-31', 'Full fare, no discount', 'Active'],
      [2, 'CAMPUS15', '15.00', '2026-09-01', '2027-01-31', 'Student rides to and from university', 'Active'],
      [3, 'AIRPORT10', '10.00', '2026-11-01', '2026-12-31', 'Airport pickups and drop-offs', 'Active'],
      [4, 'MONSOON20', '20.00', '2026-07-01', '2026-08-31', 'Rainy season offer', 'Expired']]),
    ride: rows('rideID pickup_location dropoff_location proximity status availability booking_date price preference driverID passengerID vehicleID promotionID', [
      [1, 'Johar Town', 'Liberty Market', 9.4, 'Completed', 0, '2026-12-28', '720.00', 'AC', 2, 2, 2, 1],
      [2, 'DHA Phase 6', 'Allama Iqbal Airport', 7.8, 'Completed', 0, '2026-12-28', '890.00', 'Extra luggage', 1, 1, 1, 3],
      [3, 'Bahria Orchard', 'Emporium Mall', 19.5, 'Completed', 0, '2026-12-29', '1480.00', 'AC', 3, 4, 3, 1],
      [4, 'Model Town', 'Lahore Fort', 14.2, 'Completed', 0, '2026-12-29', '1050.00', 'Quiet ride', 4, 3, 4, 1],
      [5, 'Askari 11', 'Packages Mall', 8.1, 'Cancelled', 0, '2026-12-29', '640.00', 'AC', 2, 5, 2, 1],
      [6, 'Wapda Town', 'Khayaban-e-Jinnah', 5.6, 'Completed', 0, '2026-12-30', '390.00', 'Student', 2, 2, 2, 2],
      [7, 'Gulberg III', 'Anarkali Bazaar', 7.2, 'Underway', 0, '2026-12-31', '610.00', 'AC', 1, 1, 1, 1],
      [8, 'DHA Phase 5', 'Shalimar Gardens', 16.9, 'Underway', 0, '2026-12-31', '1320.00', 'Child seat', 4, 5, 4, 1],
      [9, 'Model Town', 'Allama Iqbal Airport', 12.7, 'Requested', 1, '2026-12-31', '1140.00', 'Extra luggage', 2, 3, 2, 3]]),
    payment: rows('paymentID rideID amount payment_method payment_status payed_at', [
      [1, 1, '720.00', 'Cash', 'Paid', '2026-12-28 10:42:00'], [2, 2, '801.00', 'Card', 'Paid', '2026-12-28 17:05:00'],
      [3, 3, '1480.00', 'Cash', 'Pending', '2026-12-29 12:30:00'], [4, 4, '1050.00', 'Mobile wallet', 'Paid', '2026-12-29 16:18:00'],
      [5, 6, '331.50', 'Cash', 'Paid', '2026-12-30 08:51:00']]),
    feedback: rows('feedbackID rideID passengerID driverID rating review insights', [
      [1, 1, 2, 2, 5, 'Arrived early and knew the back roads.', 'Early arrival'], [2, 2, 1, 1, 5, 'Helped with the bags at the airport.', 'Luggage help'],
      [3, 3, 4, 3, 2, 'AC was not working for most of the trip.', 'Check vehicle AC'], [4, 4, 3, 4, 4, 'Smooth ride, some traffic near the fort.', 'Traffic delay']]),
    vehicle_maintenance: rows('vehicle_maintenanceID vehicleID date_of_maintainence description records cost', [
      [1, 3, '2026-12-30', 'AC compressor repair', 'Workshop slip 118', '14500.00'], [2, 1, '2026-12-12', 'Oil and filter change', 'Workshop slip 104', '6200.00'],
      [3, 4, '2026-11-26', 'Front brake pads', 'Workshop slip 097', '9800.00']]),
    ride_history: rows('RideHistoryID passengerID driverID rideID journey', [
      [1, 2, 2, 1, 'Johar Town to Liberty Market by Canal Road'], [2, 1, 1, 2, 'DHA Phase 6 to the airport by Ring Road'],
      [3, 4, 3, 3, 'Bahria Orchard to Emporium Mall by Raiwind Road'], [4, 3, 4, 4, 'Model Town to Lahore Fort by Ferozepur Road'],
      [5, 2, 2, 6, 'Wapda Town to Khayaban-e-Jinnah']]),
    support_request: rows('reqID passengerID rideID driverID status description submitted_at', [
      [1, 4, 3, 3, 'Open', 'Asked for a partial refund because the AC failed', '2026-12-29'],
      [2, 1, 2, 1, 'In progress', 'Left a phone charger in the back seat', '2026-12-30'],
      [3, 2, 1, 2, 'Resolved', 'Needed a receipt for the ride', '2026-12-28']])
  };
})();
if (typeof module !== 'undefined') module.exports = SAMPLE;
