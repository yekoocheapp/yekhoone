import assert from "node:assert/strict";
import {
  areDistrictsEquivalent,
  detectFarMapDistrictMismatch,
  detectNeighborhoodsInText,
  evaluateLocationConsistency,
  findNearestTehranNeighborhood,
  getNeighborhoodCenterCoords,
  matchCanonicalNeighborhood
} from "../src/lib/locationConsistency";

function main() {
  console.log("🧪 Starting YeKhoone Location Consistency & Two-Way Sync Tests...\n");

  // 1. Exact user scenario: title says سازمان برنامه شمالی while dropdown defaulted to سعادت‌آباد
  const res1 = evaluateLocationConsistency({
    title: "فروش آپارتمان 140 متری در سازمان برنامه شمالی",
    description: "واحد بسیار خوش‌نقشه",
    city: "تهران",
    district: "سعادت‌آباد",
    hasMapLocation: true
  });
  assert.equal(res1.hasBlockingMismatch, true);
  assert.equal(res1.blockingIssues[0].code, "title_district_mismatch");
  assert.equal(res1.blockingIssues[0].detectedNeighborhood, "سازمان برنامه شمالی");
  console.log("✅ 1. Exact user mismatch scenario detected (title vs default district)");

  // 2. After syncing dropdown to سازمان برنامه شمالی -> clean
  const res2 = evaluateLocationConsistency({
    title: "فروش آپارتمان 140 متری در سازمان برنامه شمالی",
    description: "واحد بسیار خوش‌نقشه",
    city: "تهران",
    district: "سازمان برنامه شمالی",
    mapDetectedDistrict: "سازمان برنامه شمالی",
    hasMapLocation: true
  });
  assert.equal(res2.hasAnyMismatch, false);
  console.log("✅ 2. Synced title + dropdown + map passes cleanly");

  // 3. Directional strictness & equivalence
  assert.equal(areDistrictsEquivalent("سازمان برنامه شمالی", "سازمان برنامه جنوبی"), false);
  assert.equal(areDistrictsEquivalent("جنت‌آباد شمالی", "جنت‌آباد مرکزی"), false);
  assert.equal(areDistrictsEquivalent("سعادت آباد", "سعادت‌آباد"), true);
  assert.equal(areDistrictsEquivalent("گیشا", "گیشا (کوی نصر)"), true);
  assert.equal(areDistrictsEquivalent("سازمان برنامه", "سازمان برنامه شمالی"), true);
  console.log("✅ 3. Directional strictness & Persian equivalence passed");

  // 4. Proximity phrase ignore ("دسترسی عالی به مترو صادقیه" must NOT false-positive)
  const proxDetected = detectNeighborhoodsInText(
    "آپارتمان ۱۴۰ متری سازمان برنامه شمالی، دسترسی عالی به مترو صادقیه",
    "تهران"
  );
  assert.deepEqual(proxDetected, ["سازمان برنامه شمالی"]);
  const res4 = evaluateLocationConsistency({
    title: "آپارتمان ۱۴۰ متری سازمان برنامه شمالی، دسترسی عالی به مترو صادقیه",
    description: "نزدیک به پونک و دسترسی سریع به بزرگراه ستاری",
    city: "تهران",
    district: "سازمان برنامه شمالی",
    hasMapLocation: true
  });
  assert.equal(res4.hasAnyMismatch, false);
  console.log("✅ 4. Proximity / metro phrase false-positive guard passed");

  // 5. Ambiguous Persian prose words guard
  const res5 = evaluateLocationConsistency({
    title: "آپارتمان نورگیر با باغچه و بهارخواب در سعادت‌آباد",
    description: "ساختمان شیک با نمای مدرن و پرواز نور طبیعی",
    city: "تهران",
    district: "سعادت‌آباد",
    hasMapLocation: true
  });
  assert.equal(res5.hasAnyMismatch, false);
  console.log("✅ 5. Ambiguous prose word false-positive guard passed");

  // 6. Offline coordinate nearest-match & center lookup
  const nearest = findNearestTehranNeighborhood(35.7369, 51.2981);
  assert.equal(nearest?.name, "سازمان برنامه شمالی");
  const center = getNeighborhoodCenterCoords("تهران", "تهران", "سازمان برنامه شمالی");
  assert.ok(center && Math.abs(center.lat - 35.7369) < 0.001);
  assert.equal(matchCanonicalNeighborhood("محله سازمان برنامه شمالی", "تهران"), "سازمان برنامه شمالی");
  assert.equal(matchCanonicalNeighborhood("گیشا", "تهران"), "گیشا (کوی نصر)");
  console.log("✅ 6. Offline coordinate lookup & canonical matching passed");

  // 7. Map vs dropdown blocking mismatch
  const res7 = evaluateLocationConsistency({
    title: "آپارتمان ۱۴۰ متری خوش‌نقشه",
    description: "",
    city: "تهران",
    district: "سعادت‌آباد",
    mapDetectedDistrict: "سازمان برنامه شمالی",
    hasMapLocation: true
  });
  assert.equal(res7.hasBlockingMismatch, true);
  assert.equal(res7.blockingIssues[0].code, "map_district_mismatch");
  assert.equal(res7.blockingIssues[0].detectedNeighborhood, "سازمان برنامه شمالی");
  console.log("✅ 7. Map vs dropdown blocking mismatch detected");

  // 8. Description-only mismatch produces soft warning (not blocking)
  const res8 = evaluateLocationConsistency({
    title: "آپارتمان ۱۴۰ متری فول امکانات",
    description: "این واحد در سازمان برنامه شمالی واقع شده است و نورگیری عالی دارد.",
    city: "تهران",
    district: "سعادت‌آباد",
    hasMapLocation: true
  });
  assert.equal(res8.hasBlockingMismatch, false);
  assert.equal(res8.softIssues.length, 1);
  assert.equal(res8.softIssues[0].code, "description_district_mismatch");
  console.log("✅ 8. Description-only mismatch classified as soft warning");

  // 9. Exact Property #26 scenario (server spatial guard catches Shahran Shomali vs Saadat Abad)
  const farMismatch = detectFarMapDistrictMismatch({
    province: "تهران",
    city: "تهران",
    district: "سعادت‌آباد",
    lat: 35.766142,
    lng: 51.289379
  });
  assert.equal(farMismatch, "شهران شمالی");
  const res9 = evaluateLocationConsistency({
    title: "فروش آپارتمان 160 متری در شهران شمالی",
    description: "",
    city: "تهران",
    district: "سعادت‌آباد",
    mapDetectedDistrict: farMismatch,
    hasMapLocation: true
  });
  assert.equal(res9.blockingIssues.length, 2);
  assert.ok(res9.blockingIssues.some((i) => i.code === "map_district_mismatch"));
  assert.ok(res9.blockingIssues.some((i) => i.code === "title_district_mismatch"));

  // Nearby edge-of-neighborhood pin (~1.2km from Saadat Abad center) must NOT false-positive
  assert.equal(
    detectFarMapDistrictMismatch({
      province: "تهران",
      city: "تهران",
      district: "سعادت‌آباد",
      lat: 35.7785,
      lng: 51.3734
    }),
    null
  );

  // Unlisted micro-neighborhood must NOT false-positive
  assert.equal(
    detectFarMapDistrictMismatch({
      province: "تهران",
      city: "تهران",
      district: "مهران (کاشانی)",
      lat: 35.766142,
      lng: 51.289379
    }),
    null
  );
  console.log("✅ 9. Server-side spatial mismatch guard (Property #26 & safe edges) passed");

  console.log("\n🎉 ALL LOCATION CONSISTENCY TESTS PASSED (9/9)!");
}

main();
