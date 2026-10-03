```
                    ┌─────────────────────┐
                    │   value <= 699 ?    │
                    └──────────┬──────────┘
                               │
                       yes     │     no
                        ↓      │      ↓
                    baseline  │   EVENT CANDIDATE
                               │      │
                               │      ↓
                               │   buffer samples
                               │      │
                               │      ↓
                               │   signal rises
                               │      │
                               │      ↓
                               │   signal falls
                               │      │
                               │      ↓
                               │   peak confirmed
                               │      │
                               │      ↓
                               │   write buffered
                               │   samples + peak
                               │      │
                               │      ↓
                               │   continue until
                               │   baseline returns

```





    // function getBufferedSamples() {
    //     const samples = new Array(bufferSize);
    //     for (let i = 0; i < bufferSize; i++) {
    //         samples[i] = buffer[(bufferStart + i) % PRE_PEAK_SAMPLES];
    //     }
    //     return samples;
    // }


                // const bufferedSamples = getBufferedSamples();
        
                // for (const bufferedSample of bufferedSamples) {
                //     await writeSample(bufferedSample, output);
                //     samplesWritten++;
                // }
