import { TestBed } from '@angular/core/testing';

import { ServicecheckService } from './servicecheck.service';

describe('ServicecheckService', () => {
  let service: ServicecheckService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ServicecheckService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
