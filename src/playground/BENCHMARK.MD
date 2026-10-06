
```js
// Original File size: 7.6 GB
// Total records/samples: 843_652_993

// Binary File size: 23.68 MB
// Total records/samples: 6_200_961
// Total blocks (4096 bytes): 1514

///////////////////////////
// ITERATE ALL SAMPLES
//////////////////////////

Records: 6200961
Time: 1.838 seconds

////////////////////////////
//  BLOCK ACCESS BENCHMARKS
////////////////////////////

// Single block:
Block: 757
Records: 4096
Time: 3.439 ms

// First blocks:
Blocks read: 10
Total time: 9.729 ms
Average: 0.973 ms/block

// Random blocks:
Blocks read: 20
Total time: 5.336 ms
Average: 0.267 ms/block

// findBlock():
Index: 600000000
Found block: 1190
Time: 0.236 ms

// Go to last block
Last block: 1513
Records: 3713
Time: 2.564 ms
First index: 765906619
Last index: 766136170

```